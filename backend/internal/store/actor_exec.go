package store

import (
	"context"
	"database/sql"
	"godevflow/backend/internal/closer"
)

func (p *Postgres) ExecAs(ctx context.Context, actor, query string, args ...any) (sql.Result, error) {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return nil, err
	}

	defer closer.Rollback("actor operation", tx.Rollback)

	if _, err := tx.ExecContext(ctx, `select set_config('gdf.user_id',$1,true)`, actor); err != nil {
		return nil, err
	}

	result, err := tx.ExecContext(ctx, query, args...)

	if err != nil {
		return nil, err
	}

	return result, tx.Commit()
}