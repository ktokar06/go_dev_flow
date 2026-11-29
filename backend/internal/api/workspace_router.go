package api

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"godevflow/backend/internal/authz"
	"godevflow/backend/internal/repository"
	"godevflow/backend/internal/service"
	"godevflow/backend/internal/store"
)

const workspacePolicyRole = "workspace-context"

func workspacePolicy(base *authz.Policy, w store.Workspace) *authz.Policy {
	stream, _ := base.Stream(w.ProfessionalRole)
	permissions := []authz.Permission{}
	add := func(permission string) {
		permissions = append(permissions, authz.Permission{Role: workspacePolicyRole, Permission: permission})
	}
	if w.Role == store.WorkspaceOwner || w.Role == store.WorkspaceAdmin {
		stream = ""
		for entity := range entityWriteFields {
			add("write." + entity)
		}
		for _, permission := range []string{"integrations.configure", "integrations.access", "read.integration-events", "read.project-invites", "read.audit-logs", "reports.tasks.all", "jobs.view-all", "jobs.metrics", "releases.quality-gate", "releases.deploy", "virtual-machines.manage", "write.virtual-machines", "team-direction.manage", "access-requests.manage-all"} {
			add(permission)
		}
	} else {
		for entity := range entityWriteFields {
			if entity == "project-members" || entity == "team-members" {
				continue
			}
			if stream != "" && base.CanWrite(w.ProfessionalRole, entity) {
				add("write." + entity)
			}
		}
		for _, entity := range []string{"tasks", "task-comments", "task-worklog", "task-links", "documents", "file-attachments"} {
			add("write." + entity)
		}
		for _, permission := range []string{"scope.assignee", "integrations.access", "integrations.configure", "releases.quality-gate", "releases.deploy", "virtual-machines.manage"} {
			if stream != "" && base.Allows(w.ProfessionalRole, permission) {
				add(permission)
			}
		}

		if stream != "" && (base.CanRead(w.ProfessionalRole, "integration-events") || base.Allows(w.ProfessionalRole, "integrations.access")) {
			add("read.integration-events")
		}
	}
	return authz.New([]authz.Role{{Name: workspacePolicyRole, Stream: stream}}, permissions)
}

func (a *API) workspaceRouter(global http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path
		if strings.HasPrefix(path, "/api/backend/virtual-machines/") && strings.HasSuffix(path, "/terminal-ticket") {
			a.issueTerminalTicket(w, r)
			return
		}
		if strings.HasSuffix(path, "/terminal") && !a.consumeTerminalTicket(r) {
			writeError(w, 401, "valid one-time terminal ticket required")
			return
		}
		if !strings.HasSuffix(path, "/terminal") {
			ctx, cancel := context.WithTimeout(r.Context(), 40*time.Second)
			defer cancel()
			r = r.WithContext(ctx)
		}
		if path == "/api/frontend/workspaces" || strings.HasPrefix(path, "/api/frontend/workspaces/") || path == "/api/frontend/workspace-invites/accept" {
			a.workspaceEndpoints(w, r)
			return
		}
		if strings.HasPrefix(path, "/api/frontend/auth/") || path == "/healthz" || path == "/readyz" {
			global.ServeHTTP(w, r)
			return
		}
		if strings.HasPrefix(path, "/api/backend/webhooks/") {
			global.ServeHTTP(w, r)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		authRequest := r.WithContext(ctx)
		claims, err := a.claims(authRequest)
		if err != nil {
			cancel()
			writeError(w, 401, "unauthorized")
			return
		}
		userID := claimString(claims, "sub")
		workspaceID := r.Header.Get("X-Workspace-ID")
		if workspaceID == "" {
			err = a.postgres.Pool.GetContext(ctx, &workspaceID, `select coalesce(active_workspace_id::text,'') from users where id=$1`, userID)
		}
		if _, parseErr := uuid.Parse(workspaceID); err != nil || parseErr != nil {
			cancel()
			writeError(w, 400, "select a workspace")
			return
		}
		membership, err := a.postgres.Membership(ctx, userID, workspaceID)
		cancel()
		if err != nil {
			writeError(w, 403, "workspace membership required")
			return
		}
		scoped, closeScope, err := a.postgres.Workspace(r.Context(), workspaceID, userID)
		if err != nil {
			writeInternalError(w, err)
			return
		}
		defer closeScope()
		copyAPI := *a
		copyAPI.postgres = scoped
		copyAPI.workspace = &membership
		copyAPI.policy = workspacePolicy(a.policy, membership)
		copyAPI.vmService = service.NewVirtualMachineService(repository.NewVirtualMachineRepository(scoped), service.SSHCommandRunner{})
		global.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), workspaceAPIKey{}, &copyAPI)))
	})
}