package store

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"godevflow/backend/internal/closer"
)

const WorkspaceOwner = "owner"
const WorkspaceAdmin = "admin"
const WorkspaceMember = "member"
const WorkspacePersonal = "personal"
const WorkspaceCompany = "company"
const LegacyWorkspaceID = "00000000-0000-4000-8000-000000000001"

var ErrWorkspaceAccess = errors.New("workspace access denied")
var ErrWorkspaceInput = errors.New("invalid workspace request")

const workspaceSelect = `select w.id,w.type,w.name,m.role,coalesce(m.professional_role,'') professional_role,ARRAY(select jsonb_array_elements_text(m.professional_roles)) professional_roles,m.member_id,w.created_at from workspaces w join workspace_members m on m.workspace_id=w.id`

func (p *Postgres) Membership(ctx context.Context, userID, workspaceID string) (Workspace, error) {
	var workspace Workspace
	err := p.Pool.GetContext(ctx, &workspace, workspaceSelect+` where m.user_id=$1 and w.id=$2`, userID, workspaceID)
	return workspace, err
}

func (p *Postgres) Workspaces(ctx context.Context, userID string) ([]Workspace, error) {
	rows, err := p.Pool.QueryxContext(ctx, workspaceSelect+` where m.user_id=$1 order by w.created_at,w.id`, userID)

	if err != nil {
		return nil, err
	}

	defer closer.Close("workspace rows", rows)
	items := []Workspace{}

	for rows.Next() {
		var item Workspace

		if err := rows.StructScan(&item); err != nil {
			return nil, err
		}

		items = append(items, item)
	}

	return items, rows.Err()
}

func createWorkspace(ctx context.Context, tx *sqlx.Tx, userID, kind, name string) (string, error) {
	if _, err := tx.ExecContext(ctx, `select set_config('gdf.user_id',$1,true)`, userID); err != nil {
		return "", err
	}

	name = strings.TrimSpace(name)

	if (kind != WorkspacePersonal && kind != WorkspaceCompany) || name == "" || len([]rune(name)) > 120 {
		return "", ErrWorkspaceInput
	}

	id := uuid.NewString()
	var owner any

	if kind == WorkspacePersonal {
		owner = userID
	}

	if _, err := tx.ExecContext(ctx, `insert into workspaces(id,type,name,personal_owner_id,created_by) values($1,$2,$3,$4,$5)`, id, kind, name, owner, userID); err != nil {
		return "", err
	}

	if err := addWorkspaceMember(ctx, tx, id, userID, WorkspaceOwner, ""); err != nil {
		return "", err
	}

	return id, nil
}

func addWorkspaceMember(ctx context.Context, tx *sqlx.Tx, workspaceID, userID, role, professional string) error {
	var kind string
	var personalOwner *string

	if err := tx.QueryRowxContext(ctx, `select type,personal_owner_id::text from workspaces where id=$1 for update`, workspaceID).Scan(&kind, &personalOwner); err != nil {
		return err
	}

	if kind == WorkspacePersonal && (personalOwner == nil || *personalOwner != userID || role != WorkspaceOwner) {
		return ErrWorkspaceAccess
	}

	var exists bool

	if err := tx.GetContext(ctx, &exists, `select exists(select 1 from workspace_members where workspace_id=$1 and user_id=$2)`, workspaceID, userID); err != nil {
		return err
	}

	if exists {
		return nil
	}

	if professional != "" {
		if err := tx.GetContext(ctx, &exists, `select exists(select 1 from roles where name=$1 and name in ('team_lead','frontend','backend','fullstack','devops','dba','qa'))`, professional); err != nil {
			return err
		}

		if !exists {
			return ErrWorkspaceInput
		}
	}

	memberID := uuid.NewString()
	_, err := tx.ExecContext(ctx, `insert into team_members(id,name,email,role,stream,workspace_id) select $1,coalesce(nullif(full_name,''),email),email,$3,(select stream from roles where name=$3),$4 from users where id=$2`, memberID, userID, professional, workspaceID)

	if err != nil {
		return err
	}

	_, err = tx.ExecContext(ctx, `insert into workspace_members(workspace_id,user_id,role,professional_role,professional_roles,member_id) values($1,$2,$3,nullif($4,''),case when $4='' then '[]'::jsonb else jsonb_build_array($4::text) end,$5)`, workspaceID, userID, role, professional, memberID)
	return err
}

func (p *Postgres) CreateWorkspace(ctx context.Context, userID, kind, name string) (Workspace, error) {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return Workspace{}, err
	}

	defer closer.Rollback("create workspace", tx.Rollback)
	id, err := createWorkspace(ctx, tx, userID, kind, name)

	if err != nil {
		return Workspace{}, err
	}

	if _, err = tx.ExecContext(ctx, `update users set active_workspace_id=$2 where id=$1`, userID, id); err != nil {
		return Workspace{}, err
	}

	if err = tx.Commit(); err != nil {
		return Workspace{}, err
	}

	return p.Membership(ctx, userID, id)
}

func (p *Postgres) RegisterWorkspace(ctx context.Context, email, name, hash, kind, company, token string) (string, Workspace, error) {
	if token != "" && (kind != "" || company != "") {
		return "", Workspace{}, ErrWorkspaceInput
	}

	if token == "" && kind != WorkspacePersonal && kind != WorkspaceCompany {
		return "", Workspace{}, ErrWorkspaceInput
	}

	if kind == WorkspacePersonal && company != "" {
		return "", Workspace{}, ErrWorkspaceInput
	}

	if strings.TrimSpace(name) == "" || len([]rune(name)) > 120 {
		return "", Workspace{}, ErrWorkspaceInput
	}

	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return "", Workspace{}, err
	}

	defer closer.Rollback("register workspace", tx.Rollback)
	id := uuid.NewString()

	if _, err = tx.ExecContext(ctx, `insert into users(id,email,full_name,password_hash,role) values($1,$2,$3,$4,'user')`, id, email, name, hash); err != nil {
		return "", Workspace{}, err
	}

	var workspaceID string

	if token != "" {
		workspaceID, err = acceptWorkspaceInvite(ctx, tx, id, email, token)
	} else {
		workspaceName := company

		if kind == WorkspacePersonal {
			workspaceName = name
		}

		workspaceID, err = createWorkspace(ctx, tx, id, kind, workspaceName)
	}

	if err != nil {
		return "", Workspace{}, err
	}

	if _, err = tx.ExecContext(ctx, `update users set active_workspace_id=$2 where id=$1`, id, workspaceID); err != nil {
		return "", Workspace{}, err
	}

	if err = tx.Commit(); err != nil {
		return "", Workspace{}, err
	}

	w, err := p.Membership(ctx, id, workspaceID)
	return id, w, err
}

func hashInvite(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func acceptWorkspaceInvite(ctx context.Context, tx *sqlx.Tx, userID, email, token string) (string, error) {
	if _, err := tx.ExecContext(ctx, `select set_config('gdf.user_id',$1,true)`, userID); err != nil {
		return "", err
	}

	var id, workspaceID, role, professional, recipient, projectRole string
	var projectID *string
	var expires time.Time
	err := tx.QueryRowxContext(ctx, `select id,workspace_id,role,coalesce(professional_role,''),email,project_id::text,project_role,expires_at from workspace_invites where token_hash=$1 and status='pending' for update`, hashInvite(token)).Scan(&id, &workspaceID, &role, &professional, &recipient, &projectID, &projectRole, &expires)

	if err != nil {
		return "", ErrWorkspaceAccess
	}

	if !strings.EqualFold(recipient, email) || !expires.After(time.Now()) {
		return "", ErrWorkspaceAccess
	}

	var kind string

	if err := tx.GetContext(ctx, &kind, `select type from workspaces where id=$1 for update`, workspaceID); err != nil {
		return "", err
	}

	if kind != WorkspaceCompany {
		return "", ErrWorkspaceAccess
	}

	if err := addWorkspaceMember(ctx, tx, workspaceID, userID, role, professional); err != nil {
		return "", err
	}

	if projectID != nil {
		var valid bool

		if err := tx.GetContext(ctx, &valid, `select exists(select 1 from projects where id=$1 and workspace_id=$2)`, *projectID, workspaceID); err != nil {
			return "", err
		}

		if !valid {
			return "", ErrWorkspaceAccess
		}

		if _, err := tx.ExecContext(ctx, `insert into project_members(project_id,member_id,project_role,workspace_id) select $1,member_id,$4,$2 from workspace_members where workspace_id=$2 and user_id=$3 on conflict(project_id,member_id) do nothing`, *projectID, workspaceID, userID, projectRole); err != nil {
			return "", err
		}
	}

	if _, err := tx.ExecContext(ctx, `update workspace_invites set status='accepted',accepted_by=$2,accepted_at=now() where id=$1`, id, userID); err != nil {
		return "", err
	}

	return workspaceID, nil
}

func (p *Postgres) AcceptWorkspaceInvite(ctx context.Context, userID, email, token string) (Workspace, error) {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return Workspace{}, err
	}

	defer closer.Rollback("accept workspace invite", tx.Rollback)
	id, err := acceptWorkspaceInvite(ctx, tx, userID, email, token)

	if err != nil {
		return Workspace{}, err
	}

	if _, err = tx.ExecContext(ctx, `update users set active_workspace_id=$2 where id=$1`, userID, id); err != nil {
		return Workspace{}, err
	}

	if err = tx.Commit(); err != nil {
		return Workspace{}, err
	}

	return p.Membership(ctx, userID, id)
}

func (p *Postgres) InviteWorkspace(ctx context.Context, actor, workspaceID, email, role, professional, projectID, projectRole string) (string, string, error) {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return "", "", err
	}

	defer closer.Rollback("invite workspace", tx.Rollback)

	if _, err := tx.ExecContext(ctx, `select set_config('gdf.user_id',$1,true)`, actor); err != nil {
		return "", "", err
	}

	var actorRole, kind string

	if err := tx.QueryRowxContext(ctx, `select m.role,w.type from workspaces w join workspace_members m on m.workspace_id=w.id where w.id=$1 and m.user_id=$2 for update of w`, workspaceID, actor).Scan(&actorRole, &kind); err != nil {
		return "", "", ErrWorkspaceAccess
	}

	if kind != WorkspaceCompany || (actorRole != WorkspaceOwner && actorRole != WorkspaceAdmin) || (role != WorkspaceMember && role != WorkspaceAdmin) || (actorRole == WorkspaceAdmin && role != WorkspaceMember) {
		return "", "", ErrWorkspaceAccess
	}

	var valid bool

	if professional != "" {
		if err := tx.GetContext(ctx, &valid, `select exists(select 1 from roles where name=$1 and name in ('team_lead','frontend','backend','fullstack','devops','dba','qa'))`, professional); err != nil {
			return "", "", err
		}

		if !valid {
			return "", "", ErrWorkspaceInput
		}
	}

	if projectID != "" {
		if err := tx.GetContext(ctx, &valid, `select exists(select 1 from projects where id=$1 and workspace_id=$2)`, projectID, workspaceID); err != nil {
			return "", "", err
		}

		if !valid {
			return "", "", ErrWorkspaceAccess
		}
	}

	raw := make([]byte, 32)

	if _, err := rand.Read(raw); err != nil {
		return "", "", err
	}

	token := hex.EncodeToString(raw)
	id := uuid.NewString()

	if projectRole == "" {
		projectRole = WorkspaceMember
	}

	_, err = tx.ExecContext(ctx, `insert into workspace_invites(id,workspace_id,email,role,professional_role,project_id,project_role,token_hash,expires_at,created_by) values($1,$2,$3,$4,nullif($5,''),nullif($6,'')::uuid,$7,$8,now()+interval '72 hours',$9)`, id, workspaceID, strings.ToLower(strings.TrimSpace(email)), role, professional, projectID, projectRole, hashInvite(token), actor)

	if err != nil {
		return "", "", err
	}

	return id, token, tx.Commit()
}

func (p *Postgres) ChangeWorkspaceMember(ctx context.Context, actor, workspaceID, target, nextRole string, remove bool) error {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}

	defer closer.Rollback("change member", tx.Rollback)

	if _, err := tx.ExecContext(ctx, `select set_config('gdf.user_id',$1,true)`, actor); err != nil {
		return err
	}

	var kind string

	if err := tx.GetContext(ctx, &kind, `select type from workspaces where id=$1 for update`, workspaceID); err != nil {
		return err
	}

	if kind != WorkspaceCompany {
		return ErrWorkspaceAccess
	}

	var actorRole, targetRole, memberID string

	if err := tx.GetContext(ctx, &actorRole, `select role from workspace_members where workspace_id=$1 and user_id=$2`, workspaceID, actor); err != nil {
		return ErrWorkspaceAccess
	}

	if err := tx.QueryRowxContext(ctx, `select role,member_id from workspace_members where workspace_id=$1 and user_id=$2`, workspaceID, target).Scan(&targetRole, &memberID); err != nil {
		return ErrWorkspaceAccess
	}

	if actorRole != WorkspaceOwner && (actorRole != WorkspaceAdmin || targetRole != WorkspaceMember || nextRole != WorkspaceMember || actor == target) {
		return ErrWorkspaceAccess
	}

	if nextRole != WorkspaceAdmin && nextRole != WorkspaceMember {
		return ErrWorkspaceInput
	}

	if targetRole == WorkspaceOwner || actor == target {
		return ErrWorkspaceAccess
	}

	if remove {
		if _, err = tx.ExecContext(ctx, `delete from project_members where workspace_id=$1 and member_id=$2`, workspaceID, memberID); err != nil {
			return err
		}

		_, err = tx.ExecContext(ctx, `delete from workspace_members where workspace_id=$1 and user_id=$2`, workspaceID, target)
	} else {
		_, err = tx.ExecContext(ctx, `update workspace_members set role=$3 where workspace_id=$1 and user_id=$2`, workspaceID, target, nextRole)
	}

	if err != nil {
		return err
	}

	return tx.Commit()
}