package store

import (
	"context"
	"database/sql"
	"errors"
	"godevflow/backend/internal/closer"

	"github.com/jmoiron/sqlx"
	"godevflow/backend/internal/usecase"
)

type inviteTransaction struct{ tx *sqlx.Tx }

func (p *Postgres) WithInviteTransaction(ctx context.Context, run func(usecase.InviteTransaction) error) error {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}

	defer closer.Rollback("sql transaction", tx.Rollback)

	if err = run(&inviteTransaction{tx: tx}); err != nil {
		return err
	}

	return tx.Commit()
}

func (t *inviteTransaction) PendingInvite(ctx context.Context, token string) (usecase.Invite, error) {
	var invite usecase.Invite
	err := t.tx.QueryRowxContext(ctx, `select project_id,email,project_role from project_invites where token=$1 and status='pending' and expires_at>now() for update`, token).Scan(&invite.ProjectID, &invite.Email, &invite.ProjectRole)

	if errors.Is(err, sql.ErrNoRows) {
		return invite, usecase.ErrInviteNotFound
	}

	return invite, err
}

func (t *inviteTransaction) EnsureMember(ctx context.Context, userID, email string) (string, error) {
	var id, name string

	if err := t.tx.QueryRowxContext(ctx, `select coalesce(member_id::text,''),coalesce(full_name,'') from users where id=$1 for update`, userID).Scan(&id, &name); err != nil {
		return "", err
	}

	if id != "" {
		return id, nil
	}

	if err := t.tx.QueryRowxContext(ctx, `insert into team_members(name,email,role) values($1,$2,'Участник команды') returning id`, name, email).Scan(&id); err != nil {
		return "", err
	}

	_, err := t.tx.ExecContext(ctx, `update users set member_id=$2 where id=$1`, userID, id)

	return id, err
}

func (t *inviteTransaction) AddMember(ctx context.Context, invite usecase.Invite, memberID string) error {
	_, err := t.tx.ExecContext(ctx, `insert into project_members(project_id,member_id,project_role) values($1,$2,$3) on conflict(project_id,member_id) do nothing`, invite.ProjectID, memberID, invite.ProjectRole)

	return err
}

func (t *inviteTransaction) ConsumeInvite(ctx context.Context, token, email string) error {
	_, err := t.tx.ExecContext(ctx, `update project_invites set status='accepted',accepted_by=$2,accepted_at=now() where token=$1`, token, email)

	return err
}