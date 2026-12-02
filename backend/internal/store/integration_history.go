package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strings"

	"github.com/google/uuid"
	"godevflow/backend/internal/closer"
	"godevflow/backend/internal/integrations"
)

var ErrIntegrationChanged = errors.New("integration configuration or sync lease changed")

func (p *Postgres) ImportIntegrationHistory(ctx context.Context, provider, baseURL, version, jobID, lease string, runs []integrations.HistoryRun, cursor integrations.HistoryCursor) error {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}

	defer closer.Rollback("import integration history", tx.Rollback)
	var currentLease string
	err = tx.GetContext(ctx, &currentLease, `select coalesce(lease_token::text,'') from background_jobs where id=$1 and status='running' and lease_until>now() for update`, jobID)

	if errors.Is(err, sql.ErrNoRows) || (err == nil && currentLease != lease) {
		return ErrIntegrationChanged
	}

	if err != nil {
		return err
	}

	var workspace string
	err = tx.GetContext(ctx, &workspace, `select workspace_id::text from integration_configs where integration_key=$1 and enabled and updated_date::text=$2 for share`, provider, version)

	if errors.Is(err, sql.ErrNoRows) {
		return ErrIntegrationChanged
	}

	if err != nil {
		return err
	}

	for _, run := range runs {
		identity, err := json.Marshal([]string{workspace, provider, strings.TrimRight(baseURL, "/"), run.ExternalID})

		if err != nil {
			return err
		}

		id := uuid.NewSHA1(uuid.NameSpaceURL, identity)
		payload, err := json.Marshal(map[string]any{"imported": true, "external_id": run.ExternalID, "details": run.Payload})

		if err != nil {
			return err
		}

		_, err = tx.ExecContext(ctx, `insert into integration_events(id,source,type,status,message,payload,occurred_at) values($1,$2,'run',$3,$4,$5::jsonb,$6) on conflict(id) do update set status=excluded.status,message=excluded.message,payload=excluded.payload,occurred_at=excluded.occurred_at`, id, provider, run.Status, run.Name, string(payload), run.StartedAt)

		if err != nil {
			return err
		}
	}

	checkpoint, err := json.Marshal(cursor)

	if err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx, `update background_jobs set progress=$2::jsonb,updated_at=now() where id=$1`, jobID, string(checkpoint)); err != nil {
		return err
	}

	return tx.Commit()
}