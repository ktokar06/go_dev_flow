package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"

	"godevflow/backend/internal/closer"
)

var ErrReleaseChanged = errors.New("release changed or deployment is active")

func (p *Postgres) ReleaseGate(ctx context.Context, id, user, version, environment, ciJob string, ci bool) (map[string]any, error) {
	tx, err := p.Pool.BeginTxx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead})

	if err != nil {
		return nil, err
	}

	defer closer.Rollback("release gate", tx.Rollback)
	var project string
	err = tx.GetContext(ctx, &project, `select coalesce(project_id::text,'') from releases where id=$1 and coalesce(version,'')=$2 and coalesce(environment,'')=$3 and ci_job=$4 and archived_at is null for update`, id, version, environment, ciJob)

	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrReleaseChanged
	}

	if err != nil {
		return nil, err
	}

	var documentation, defects, tests, review, approval bool
	err = tx.QueryRowxContext(ctx, `select
		exists(select 1 from documents where project_id::text=$1 and version=$2 and status in ('approved','published') and archived_at is null),
		not exists(select 1 from defects where project_id::text=$1 and severity in ('critical','blocker') and coalesce(status,'') not in ('closed','resolved','fixed') and archived_at is null),
		coalesce((select status='passed' and total>0 and passed=total and coalesce(failed,0)=0 and coalesce(skipped,0)=0 from test_runs where project_id::text=$1 and build=$2 and environment=$3 and archived_at is null order by started_at desc nulls last,created_date desc limit 1),false),
		exists(select 1 from code_files where project_id::text=$1 and status='approved' and archived_at is null) and not exists(select 1 from code_files where project_id::text=$1 and coalesce(status,'')<>'approved' and archived_at is null),
		coalesce((select status='approved' from release_approvals where release_id=$4 and version=$2 and environment=$3 order by created_at desc,id desc limit 1),false)`, project, version, environment, id).Scan(&documentation, &defects, &tests, &review, &approval)

	if err != nil {
		return nil, err
	}

	checks := map[string]bool{"documentation": documentation, "critical_defects": defects && project != "", "test_runs": tests, "code_review": review, "ci": ci && version != "", "approval": approval}
	reasons := []string{}
	passed := 0

	for _, key := range []string{"documentation", "critical_defects", "test_runs", "code_review", "ci", "approval"} {
		if checks[key] {
			passed++
		} else {
			reasons = append(reasons, key)
		}
	}

	status := "failed"

	if passed == len(checks) {
		status = "passed"
	}

	encodedChecks, err := json.Marshal(checks)

	if err != nil {
		return nil, err
	}

	encodedReasons, err := json.Marshal(reasons)

	if err != nil {
		return nil, err
	}

	var runID string
	readiness := passed * 100 / len(checks)
	err = tx.GetContext(ctx, &runID, `insert into release_gate_runs(release_id,user_id,version,status,checks,reasons,readiness) values($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7) returning id`, id, user, version, status, string(encodedChecks), string(encodedReasons), readiness)

	if err != nil {
		return nil, err
	}

	if _, err := tx.ExecContext(ctx, `update releases set readiness=$2,gate_checks=$3::jsonb where id=$1`, id, readiness, string(encodedChecks)); err != nil {
		return nil, err
	}

	return map[string]any{"id": runID, "release_id": id, "version": version, "status": status, "checks": checks, "reasons": reasons, "readiness": readiness}, tx.Commit()
}