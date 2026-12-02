package jobs

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"godevflow/backend/internal/closer"
	"godevflow/backend/internal/store"
)

type Store struct {
	DB store.Database
}

func (s Store) Enqueue(ctx context.Context, userID, key string, input Request) (Job, bool, error) {
	tx, err := s.DB.BeginTxx(ctx, nil)

	if err != nil {
		return Job{}, false, err
	}

	defer closer.Rollback("enqueue job", tx.Rollback)
	job, created, err := s.EnqueueTx(ctx, tx, userID, key, input)

	if err != nil {
		return Job{}, false, err
	}

	return job, created, tx.Commit()
}

func (s Store) EnqueueTx(ctx context.Context, tx *sqlx.Tx, userID, key string, input Request) (Job, bool, error) {
	var job Job
	queue := "light"

	switch input.Kind {
	case "integration.sync":
		if input.Integration != "jenkins" && input.Integration != "n8n" {
			return job, false, ErrInvalid
		}

		queue = "heavy"
	case "integration.check":
		if input.Integration != "jenkins" && input.Integration != "kafka" && input.Integration != "n8n" {
			return job, false, ErrInvalid
		}
	case "report.tasks":
		if input.Integration != "" || input.ConfigVersion != "" {
			return job, false, ErrInvalid
		}
		queue = "heavy"
	default:
		return job, false, ErrInvalid
	}

	if len(key) == 0 || len(key) > 128 {
		return job, false, ErrInvalid
	}
	payload, err := json.Marshal(input)

	if err != nil {
		return job, false, err
	}
	if _, err := tx.ExecContext(ctx, `select pg_advisory_xact_lock(73641501)`); err != nil {
		return job, false, err
	}
	err = tx.GetContext(ctx, &job, "select "+jobColumns+" from background_jobs where user_id=$1 and idempotency_key=$2", userID, key)

	if err == nil {
		var previous Request

		if json.Unmarshal(job.Payload, &previous) != nil || previous != input {
			return job, false, ErrConflict
		}

		return job, false, nil
	}

	if !errors.Is(err, sql.ErrNoRows) {
		return job, false, err
	}
	var count, own int

	if err := tx.QueryRowxContext(ctx, `select count(*),count(*) filter(where user_id=$1) from background_jobs where status in ('queued','running','retry')`, userID).Scan(&count, &own); err != nil {
		return job, false, err
	}

	if count >= MaxActiveJobs || own >= MaxUserJobs {
		return job, false, ErrCapacity
	}
	var pending int

	if err := tx.GetContext(ctx, &pending, `select count(*) from job_outbox where published_at is null`); err != nil {
		return job, false, err
	}

	if pending >= MaxActiveJobs {
		return job, false, ErrCapacity
	}
	err = tx.GetContext(ctx, &job, `insert into background_jobs(user_id,kind,queue,payload,idempotency_key) values($1,$2,$3,$4,$5) returning `+jobColumns, userID, input.Kind, queue, string(payload), key)

	if err != nil {
		return job, false, err
	}

	if _, err := tx.ExecContext(ctx, `insert into job_outbox(job_id,generation,destination) values($1,0,$2)`, job.ID, queue); err != nil {
		return job, false, err
	}

	return job, true, nil
}

func (s Store) Get(ctx context.Context, id, owner string, admin bool) (Job, error) {
	var job Job
	err := s.DB.GetContext(ctx, &job, "select "+jobColumns+" from background_jobs where id=$1 and (user_id=$2 or $3)", id, owner, admin)

	return job, err
}

func (s Store) Claim(ctx context.Context, id, queue string, generation int) (Job, error) {
	var job Job
	err := s.DB.GetContext(ctx, &job, `update background_jobs set status='running',attempts=attempts+1,lease_token=$4,lease_until=now()+interval '5 minutes',updated_at=now() where id=$1 and queue=$2 and generation=$3 and status in ('queued','retry') and attempts<$5 returning `+jobColumns, id, queue, generation, uuid.NewString(), MaxAttempts)

	return job, err
}

func (s Store) Complete(ctx context.Context, job Job, result any, code string, retry bool) error {
	tx, err := s.DB.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}
	defer closer.Rollback("complete job", tx.Rollback)
	var current Job
	err = tx.GetContext(ctx, &current, "select "+jobColumns+" from background_jobs where id=$1 and lease_token=$2 and status='running' for update", job.ID, job.LeaseToken)

	if errors.Is(err, sql.ErrNoRows) {
		return nil
	}

	if err != nil {
		return err
	}
	status := "succeeded"
	destination := ""
	delay := time.Duration(0)

	if code != "" {
		status, destination = "failed", "dead"

		if retry && current.Attempts < MaxAttempts {
			status, destination = "retry", job.Queue
			delay = retryDelay(current.Attempts)
		}
	}

	if code == "CONTINUE" && current.Kind == "integration.sync" {
		status, destination, code = "retry", job.Queue, ""
		delay = 0

		if _, err := tx.ExecContext(ctx, `update background_jobs set attempts=0 where id=$1`, job.ID); err != nil {
			return err
		}
	}
	encoded, err := json.Marshal(result)

	if err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx, `update background_jobs set status=$2,result=$3,error_code=$4,lease_token=null,lease_until=null,generation=generation+1,updated_at=now(),finished_at=case when $2 in ('succeeded','failed') then now() else null end where id=$1`, job.ID, status, string(encoded), code); err != nil {
		return err
	}

	if destination != "" {
		if _, err := tx.ExecContext(ctx, `insert into job_outbox(job_id,generation,destination,available_at,workspace_id) values($1,$2,$3,now()+$4*interval '1 millisecond',$5)`, job.ID, current.Generation+1, destination, delay.Milliseconds(), current.WorkspaceID); err != nil {
			return err
		}
	}

	return tx.Commit()
}

func (s Store) Recover(ctx context.Context) error {
	_, err := s.DB.ExecContext(ctx, `with expired as (select id from background_jobs where status='running' and lease_until<now() order by lease_until limit 100 for update skip locked), recovered as (update background_jobs j set status=case when attempts>=$1 then 'failed' else 'retry' end,error_code='WORKER_INTERRUPTED',lease_token=null,lease_until=null,generation=generation+1,updated_at=now(),finished_at=case when attempts>=$1 then now() else null end from expired e where j.id=e.id returning j.id,j.generation,j.queue,j.status,j.workspace_id) insert into job_outbox(job_id,generation,destination,workspace_id) select id,generation,case when status='failed' then 'dead' else queue end,workspace_id from recovered`, MaxAttempts)

	return err
}