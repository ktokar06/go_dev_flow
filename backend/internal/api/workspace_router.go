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
	stream := w.StreamScope()
	permissions := []authz.Permission{}
	add := func(permission string) {
		permissions = append(permissions, authz.Permission{Role: workspacePolicyRole, Permission: permission})
	}

	if w.Role == store.WorkspaceOwner || w.Role == store.WorkspaceAdmin {
		add("access-requests.approve")
		add("write.virtual-machines")
		stream = ""

		for entity := range entityWriteFields {
			add("write." + entity)
		}

		for _, permission := range []string{"virtual-machines.manage", "integrations.configure", "integrations.read", "integrations.test", "read.integration-events", "read.project-invites", "read.audit-logs", "reports.tasks.all", "releases.quality-gate", "releases.deploy", "team-direction.manage", "access-requests.manage-all"} {
			add(permission)
		}
	} else {
		professionalRoles := w.Specializations()

		for entity := range entityWriteFields {
			if entity == "project-members" || entity == "team-members" || entity == "projects" {
				continue
			}

			for _, professional := range professionalRoles {
				if base.CanWrite(professional, entity) {
					add("write." + entity)
				}
			}
		}

		for _, entity := range []string{"tasks", "task-comments", "task-worklog", "task-links", "documents", "document-comments", "file-attachments", "team-checkins", "access-requests"} {
			add("write." + entity)
		}

		for _, permission := range []string{"virtual-machines.manage", "integrations.read", "releases.quality-gate", "releases.deploy", "reports.tasks.all"} {
			for _, professional := range professionalRoles {
				if base.Allows(professional, permission) {
					add(permission)

					if permission == "virtual-machines.manage" {
						add("write.virtual-machines")
					}
				}
			}
		}

		for _, professional := range professionalRoles {
			if base.CanRead(professional, "integration-events") || base.Allows(professional, "integrations.access") {
				add("read.integration-events")
			}
		}
	}

	return authz.New([]authz.Role{{Name: workspacePolicyRole, Stream: stream}}, permissions)
}

func (a *API) workspaceRouter(global http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path

		if (path == "/api/virtual-machines" || strings.HasPrefix(path, "/api/virtual-machines/")) && !service.InfrastructureAvailable() {
			writeError(w, http.StatusServiceUnavailable, service.ErrInfrastructureUnavailable.Error())
			return
		}

		if strings.HasPrefix(path, "/api/virtual-machines/") && strings.HasSuffix(path, "/terminal-ticket") {
			a.issueTerminalTicket(w, r)
			return
		}

		console := strings.HasPrefix(path, "/api/virtual-machines/") && strings.HasSuffix(path, "/console")

		if (strings.HasSuffix(path, "/terminal") || console) && !a.consumeTerminalTicket(r) {
			writeError(w, 401, "valid one-time terminal ticket required")
			return
		}

		if !strings.HasSuffix(path, "/terminal") && !console {
			ctx, cancel := context.WithTimeout(r.Context(), 40*time.Second)
			defer cancel()
			r = r.WithContext(ctx)
		}

		if path == "/api/workspaces" || strings.HasPrefix(path, "/api/workspaces/") || path == "/api/workspace-invites/accept" {
			a.workspaceEndpoints(w, r)
			return
		}

		if strings.HasPrefix(path, "/api/auth/") || path == "/healthz" || path == "/readyz" {
			global.ServeHTTP(w, r)
			return
		}

		if strings.HasPrefix(path, "/api/webhooks/") {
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

		if !a.allowWorkspaceOperation(w, r, userID, workspaceID) {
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