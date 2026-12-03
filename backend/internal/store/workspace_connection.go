package store

import (
	"context"
	"database/sql/driver"
	"errors"
	"time"

	"github.com/jmoiron/sqlx"
)

func (p *Postgres) Workspace(ctx context.Context, workspaceID, userID string) (*Postgres, func(), error) {
	db, ok := p.Pool.(*sqlx.DB)

	if p.Runtime != nil {
		db = p.Runtime
		ok = true
	}

	if !ok {
		return nil, nil, errors.New("workspace requires root pool")
	}

	acquireCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	conn, err := db.Connx(acquireCtx)

	if err != nil {
		return nil, nil, err
	}

	cleanup := func() {
		reset, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()

		if _, err := conn.ExecContext(reset, "RESET ROLE; RESET gdf.workspace_id; RESET gdf.user_id"); err != nil {
			_ = conn.Raw(func(any) error { return driver.ErrBadConn })
		}

		_ = conn.Close()
	}

	if _, err := conn.ExecContext(acquireCtx, `select set_config('gdf.workspace_id',$1,false),set_config('gdf.user_id',$2,false)`, workspaceID, userID); err != nil {
		cleanup()
		return nil, nil, err
	}

	if _, err := conn.ExecContext(acquireCtx, "SET ROLE gdf_runtime"); err != nil {
		cleanup()
		return nil, nil, err
	}

	return &Postgres{Pool: conn, SecretCipher: p.SecretCipher}, cleanup, nil
}