package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"

	"godevflow/backend/internal/closer"
)

func (p *Postgres) BeginDeployment(ctx context.Context, releaseID, user, key, action, version, environment, job, configVersion string) (map[string]any, bool, error) {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return nil, false, err
	}

	defer closer.Rollback("begin deployment", tx.Rollback)
	var locked string
	err = tx.GetContext(ctx, &locked, `select id from releases where id=$1 and archived_at is null for update`, releaseID)

	if err != nil {
		return nil, false, err
	}

	var raw []byte
	err = tx.GetContext(ctx, &raw, `select row_to_json(d) from release_deployments d where release_id=$1 and idempotency_key=$2`, releaseID, key)

	if err == nil {
		var result map[string]any

		if err := json.Unmarshal(raw, &result); err != nil {
			return nil, false, err
		}

		if result["action"] != action || result["target_version"] != version {
			return nil, false, ErrReleaseChanged
		}

		return result, false, tx.Commit()
	}

	if !errors.Is(err, sql.ErrNoRows) {
		return nil, false, err
	}

	var valid bool
	err = tx.GetContext(ctx, &valid, `select not exists(select 1 from release_deployments where release_id=$1 and status in ('pending','running'))
		and exists(select 1 from releases where id=$1 and coalesce(environment,'')=$2 and (($3='deploy' and version=$4 and deploy_job=$5) or ($3='rollback' and rollback_job=$5)))
		and exists(select 1 from integration_configs where integration_key='jenkins' and enabled and updated_date::text=$6)
		and ($3='deploy' or exists(select 1 from release_deployments where release_id=$1 and environment=$2 and target_version=$4 and status in ('succeeded','rolled_back')))`, releaseID, environment, action, version, job, configVersion)

	if err != nil {
		return nil, false, err
	}

	if !valid {
		return nil, false, ErrReleaseChanged
	}

	err = tx.GetContext(ctx, &raw, `with inserted as (insert into release_deployments(release_id,user_id,environment,status,action,target_version,job_name,config_version,idempotency_key) values($1,$2,$3,'pending',$4,$5,$6,$7,$8) returning *) select row_to_json(inserted) from inserted`, releaseID, user, environment, action, version, job, configVersion, key)

	if err != nil {
		return nil, false, err
	}

	var result map[string]any

	if err := json.Unmarshal(raw, &result); err != nil {
		return nil, false, err
	}

	return result, true, tx.Commit()
}

func (p *Postgres) UpdateDeployment(ctx context.Context, id, status, reference, message string) error {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}

	defer closer.Rollback("update deployment", tx.Rollback)
	var releaseID, action string
	err = tx.GetContext(ctx, &releaseID, `select release_id from release_deployments where id=$1`, id)

	if err != nil {
		return err
	}

	var locked string

	if err := tx.GetContext(ctx, &locked, `select id from releases where id=$1 for update`, releaseID); err != nil {
		return err
	}

	err = tx.QueryRowxContext(ctx, `update release_deployments set status=case when $2='succeeded' and action='rollback' then 'rolled_back' else $2 end,external_job_id=nullif($3,''),error=nullif($4,''),finished_at=case when $2 in ('succeeded','failed','cancelled') then now() else null end where id=$1 and status in ('pending','running') returning release_id,action`, id, status, reference, message).Scan(&releaseID, &action)

	if errors.Is(err, sql.ErrNoRows) {
		return nil
	}

	if err != nil {
		return err
	}

	if status == "succeeded" {
		releaseStatus := "deployed"

		if action == "rollback" {
			releaseStatus = "rolled_back"
		}

		if _, err := tx.ExecContext(ctx, `update releases r set status=$2,deployed_at=now() from release_deployments d where r.id=$1 and d.id=$3 and coalesce(r.environment,'')=d.environment and (d.action='rollback' or r.version=d.target_version)`, releaseID, releaseStatus, id); err != nil {
			return err
		}
	}

	return tx.Commit()
}