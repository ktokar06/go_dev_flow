package store

import (
	"context"
	"database/sql"

	"godevflow/backend/internal/closer"
)

func (p *Postgres) ChangePassword(ctx context.Context, userID, expectedHash, nextHash string) error {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}

	defer closer.Rollback("change password", tx.Rollback)
	result, err := tx.ExecContext(ctx, `update users set password_hash=$3,auth_version=auth_version+1,updated_date=now() where id=$1 and password_hash=$2`, userID, expectedHash, nextHash)

	if err != nil {
		return err
	}

	count, err := result.RowsAffected()

	if err != nil {
		return err
	}

	if count != 1 {
		return sql.ErrNoRows
	}

	if _, err := tx.ExecContext(ctx, `update password_reset_tokens set used_at=now() where user_id=$1 and used_at is null`, userID); err != nil {
		return err
	}

	return tx.Commit()
}

func (p *Postgres) ResetPassword(ctx context.Context, tokenHash, nextHash string) error {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}

	defer closer.Rollback("reset password", tx.Rollback)
	var userID string

	if err := tx.QueryRowxContext(ctx, `select u.id from users u join password_reset_tokens t on t.user_id=u.id where t.token_hash=$1 and t.used_at is null and t.expires_at>now() for update of u`, tokenHash).Scan(&userID); err != nil {
		return err
	}

	var consumed string

	if err := tx.QueryRowxContext(ctx, `update password_reset_tokens set used_at=now() where token_hash=$1 and used_at is null and expires_at>now() returning user_id`, tokenHash).Scan(&consumed); err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx, `update users set password_hash=$2,auth_version=auth_version+1,updated_date=now() where id=$1`, userID, nextHash); err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx, `update password_reset_tokens set used_at=now() where user_id=$1 and used_at is null`, userID); err != nil {
		return err
	}

	return tx.Commit()
}