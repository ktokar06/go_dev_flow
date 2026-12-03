package store

import (
	"context"
	"godevflow/backend/internal/closer"
)

func (p *Postgres) AcceptWebhook(ctx context.Context, workspace, provider, eventID, kind, status, message, topic, project string, payload []byte) (bool, error) {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return false, err
	}

	defer closer.Rollback("webhook receipt", tx.Rollback)
	result, err := tx.ExecContext(ctx, `insert into webhook_receipts(workspace_id,provider,event_id) values($1,$2,$3) on conflict do nothing`, workspace, provider, eventID)

	if err != nil {
		return false, err
	}

	count, err := result.RowsAffected()

	if err != nil {
		return false, err
	}

	if count == 0 {
		return false, nil
	}

	if _, err := tx.ExecContext(ctx, `insert into integration_events(source,type,status,message,topic,project_name,payload,workspace_id) values($1,$2,$3,$4,$5,$6,$7,$8)`, provider, kind, status, message, topic, project, string(payload), workspace); err != nil {
		return false, err
	}

	return true, tx.Commit()
}