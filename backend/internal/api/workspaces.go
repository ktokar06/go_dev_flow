package api

import (
	"database/sql"
	"encoding/json"
	"errors"
	"mime"
	"net/http"
	"net/mail"
	"strings"

	"github.com/google/uuid"
	"godevflow/backend/internal/closer"
	"godevflow/backend/internal/store"
)

func writeWorkspaceError(w http.ResponseWriter, err error) {
	if errors.Is(err, store.ErrWorkspaceInput) {
		writeError(w, 422, "invalid workspace fields")
		return
	}

	if errors.Is(err, store.ErrWorkspaceAccess) || errors.Is(err, sql.ErrNoRows) {
		writeError(w, 403, "workspace operation denied")
		return
	}

	writeStoreError(w, err)
}

func (a *API) workspaceEndpoints(w http.ResponseWriter, r *http.Request) {
	if r.ContentLength != 0 && (r.Method == http.MethodPost || r.Method == http.MethodPatch) {
		mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))

		if err != nil || mediaType != "application/json" {
			writeError(w, 415, "application/json required")
			return
		}
	}

	claims, err := a.claims(r)

	if err != nil {
		writeError(w, 401, "unauthorized")
		return
	}

	userID := claimString(claims, "sub")

	if r.URL.Path == "/api/workspace-invites/accept" {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			writeError(w, 405, "method not allowed")
			return
		}

		var input struct {
			Token string `json:"token"`
		}

		if decodeJSON(w, r, &input) != nil || input.Token == "" {
			writeError(w, 422, "token required")
			return
		}

		workspace, err := a.postgres.AcceptWorkspaceInvite(r.Context(), userID, claimString(claims, "email"), input.Token)

		if err != nil {
			writeWorkspaceError(w, err)
			return
		}

		writeJSON(w, 200, workspace)
		return
	}

	path := strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/workspaces"), "/")

	if path == "" {
		switch r.Method {
		case http.MethodGet:
			items, err := a.postgres.Workspaces(r.Context(), userID)
			if err != nil {
				writeInternalError(w, err)
				return
			}
			var active string
			if err := a.postgres.Pool.GetContext(r.Context(), &active, `select coalesce(active_workspace_id::text,'') from users where id=$1`, userID); err != nil {
				writeInternalError(w, err)
				return
			}
			writeJSON(w, 200, map[string]any{"items": items, "active_workspace_id": active})
		case http.MethodPost:
			var input struct {
				Type string `json:"type"`
				Name string `json:"name"`
			}
			if decodeJSON(w, r, &input) != nil {
				writeError(w, 422, "invalid fields")
				return
			}
			item, err := a.postgres.CreateWorkspace(r.Context(), userID, input.Type, input.Name)
			if err != nil {
				writeWorkspaceError(w, err)
				return
			}
			writeJSON(w, 201, item)
		default:
			w.Header().Set("Allow", "GET, POST")
			writeError(w, 405, "method not allowed")
		}

		return
	}

	parts := strings.Split(path, "/")

	if len(parts) > 3 {
		writeError(w, 404, "not found")
		return
	}

	if _, err := uuid.Parse(parts[0]); err != nil {
		writeError(w, 400, "invalid workspace id")
		return
	}

	workspace, err := a.postgres.Membership(r.Context(), userID, parts[0])

	if err != nil {
		writeWorkspaceError(w, err)
		return
	}

	manager := workspace.Role == store.WorkspaceOwner || workspace.Role == store.WorkspaceAdmin

	if len(parts) == 1 {
		if r.Method == http.MethodGet {
			writeJSON(w, 200, workspace)
			return
		}

		if r.Method == http.MethodPatch && manager {
			var input struct {
				Name string `json:"name"`
			}

			if decodeJSON(w, r, &input) != nil || strings.TrimSpace(input.Name) == "" || len([]rune(input.Name)) > 120 {
				writeError(w, 422, "invalid name")
				return
			}

			_, err := a.postgres.ExecAs(r.Context(), userID, `update workspaces set name=$2,updated_at=now() where id=$1 and exists(select 1 from workspace_members where workspace_id=$1 and user_id=$3 and role in ('owner','admin'))`, workspace.ID, strings.TrimSpace(input.Name), userID)

			if err != nil {
				writeInternalError(w, err)
				return
			}

			workspace.Name = input.Name
			writeJSON(w, 200, workspace)
			return
		}

		writeError(w, 403, "operation denied")
		return
	}

	switch parts[1] {
	case "specializations":
		if len(parts) != 3 || r.Method != http.MethodPatch {
			writeError(w, 405, "use PATCH with user id")
			return
		}
		if !manager {
			writeError(w, 403, "forbidden")
			return
		}
		var input struct {
			Roles []string `json:"professional_roles"`
		}
		if decodeJSON(w, r, &input) != nil || len(input.Roles) > 7 {
			writeError(w, 422, "invalid specializations")
			return
		}
		allowed := map[string]bool{"team_lead": true, "frontend": true, "backend": true, "fullstack": true, "devops": true, "dba": true, "qa": true}
		seen := map[string]bool{}
		for _, role := range input.Roles {
			if !allowed[role] || seen[role] {
				writeError(w, 422, "unknown or duplicate specialization")
				return
			}

			seen[role] = true
		}
		if input.Roles == nil {
			input.Roles = []string{}
		}
		raw, err := json.Marshal(input.Roles)
		if err != nil {
			writeInternalError(w, err)
			return
		}
		result, err := a.postgres.ExecAs(r.Context(), userID, `with updated as (
			update workspace_members set professional_roles=$3::jsonb, professional_role=nullif($3::jsonb->>0,'')
			where workspace_id=$1 and user_id=$2 and exists(select 1 from workspace_members actor where actor.workspace_id=$1 and actor.user_id=$4 and actor.role in ('owner','admin'))
			returning member_id, professional_role
		) update team_members m set role=coalesce(updated.professional_role,''), stream=(select stream from roles where name=updated.professional_role)
		from updated where m.id=updated.member_id`, workspace.ID, parts[2], string(raw), userID)
		if err != nil {
			writeStoreError(w, err)
			return
		}
		count, err := result.RowsAffected()
		if err != nil {
			writeInternalError(w, err)
			return
		}
		if count != 1 {
			writeError(w, 404, "member not found")
			return
		}
		w.WriteHeader(204)
	case "select":
		if len(parts) != 2 || r.Method != http.MethodPost {
			writeError(w, 405, "use POST")
			return
		}
		_, err := a.postgres.Pool.ExecContext(r.Context(), `update users set active_workspace_id=$2 where id=$1 and exists(select 1 from workspace_members where user_id=$1 and workspace_id=$2)`, userID, workspace.ID)
		if err != nil {
			writeInternalError(w, err)
			return
		}
		writeJSON(w, 200, workspace)
	case "members":
		if len(parts) == 3 && (r.Method == http.MethodPatch || r.Method == http.MethodDelete) {
			var input struct {
				Role string `json:"role"`
			}
			input.Role = store.WorkspaceMember

			if r.Method == http.MethodPatch && decodeJSON(w, r, &input) != nil {
				writeError(w, 422, "invalid role")
				return
			}

			if _, err := uuid.Parse(parts[2]); err != nil {
				writeError(w, 400, "invalid user id")
				return
			}

			err := a.postgres.ChangeWorkspaceMember(r.Context(), userID, workspace.ID, parts[2], input.Role, r.Method == http.MethodDelete)

			if err != nil {
				writeWorkspaceError(w, err)
				return
			}

			w.WriteHeader(204)
			return
		}
		if len(parts) != 2 || r.Method != http.MethodGet {
			writeError(w, 405, "method not allowed")
			return
		}
		rows, err := a.postgres.Pool.QueryxContext(r.Context(), `select jsonb_build_object('user_id',m.user_id,'role',m.role,'professional_role',coalesce(m.professional_role,''),'professional_roles',m.professional_roles,'member_id',m.member_id,'full_name',u.full_name,'email',u.email) from workspace_members m join users u on u.id=m.user_id where m.workspace_id=$1 order by m.created_at`, workspace.ID)
		if err != nil {
			writeInternalError(w, err)
			return
		}
		defer closer.Close("members", rows)
		items := []map[string]any{}
		for rows.Next() {
			var raw []byte

			if err := rows.Scan(&raw); err != nil {
				writeInternalError(w, err)
				return
			}

			item := map[string]any{}

			if err := json.Unmarshal(raw, &item); err != nil {
				writeInternalError(w, err)
				return
			}

			items = append(items, item)
		}
		if err := rows.Err(); err != nil {
			writeInternalError(w, err)
			return
		}
		writeJSON(w, 200, map[string]any{"items": items})
	case "invites":
		if !manager {
			writeError(w, 403, "forbidden")
			return
		}
		if len(parts) == 3 && r.Method == http.MethodDelete {
			result, err := a.postgres.ExecAs(r.Context(), userID, `update workspace_invites set status='revoked' where id=$1 and workspace_id=$2 and status='pending' and exists(select 1 from workspace_members where workspace_id=$2 and user_id=$3 and (role='owner' or (role='admin' and workspace_invites.role='member')))`, parts[2], workspace.ID, userID)

			if err != nil {
				writeStoreError(w, err)
				return
			}

			count, err := result.RowsAffected()

			if err != nil {
				writeInternalError(w, err)
				return
			}

			if count == 0 {
				writeError(w, 404, "invite not found")
				return
			}

			w.WriteHeader(204)
			return
		}
		if len(parts) != 2 {
			writeError(w, 404, "not found")
			return
		}
		if r.Method == http.MethodPost {
			var input struct {
				Email        string `json:"email"`
				Role         string `json:"role"`
				Professional string `json:"professional_role"`
				ProjectID    string `json:"project_id"`
				ProjectRole  string `json:"project_role"`
			}

			if decodeJSON(w, r, &input) != nil {
				writeError(w, 422, "invalid invite")
				return
			}

			address, err := mail.ParseAddress(input.Email)

			if err != nil || address.Address != input.Email {
				writeError(w, 422, "invalid email")
				return
			}

			id, token, err := a.postgres.InviteWorkspace(r.Context(), userID, workspace.ID, input.Email, input.Role, input.Professional, input.ProjectID, input.ProjectRole)

			if err != nil {
				writeWorkspaceError(w, err)
				return
			}

			writeJSON(w, 201, map[string]string{"id": id, "token": token})
			return
		}
		if r.Method == http.MethodGet {
			rows, err := a.postgres.Pool.QueryxContext(r.Context(), `select jsonb_build_object('id',id,'email',email,'role',role,'professional_role',professional_role,'project_id',project_id,'status',status,'expires_at',expires_at,'created_at',created_at) from workspace_invites where workspace_id=$1 order by created_at desc`, workspace.ID)

			if err != nil {
				writeInternalError(w, err)
				return
			}

			defer closer.Close("invites", rows)
			items := []map[string]any{}

			for rows.Next() {
				var raw []byte

				if err := rows.Scan(&raw); err != nil {
					writeInternalError(w, err)
					return
				}

				item := map[string]any{}

				if err := json.Unmarshal(raw, &item); err != nil {
					writeInternalError(w, err)
					return
				}

				items = append(items, item)
			}

			if err := rows.Err(); err != nil {
				writeInternalError(w, err)
				return
			}

			writeJSON(w, 200, map[string]any{"items": items})
			return
		}
		writeError(w, 405, "method not allowed")
	default:
		writeError(w, 404, "not found")
	}
}