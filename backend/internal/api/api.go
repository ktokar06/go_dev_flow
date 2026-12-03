package api

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"godevflow/backend/internal/closer"
	"io"
	"log/slog"
	"mime"
	"net/http"
	"net/mail"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"

	"godevflow/backend/internal/authz"
	"godevflow/backend/internal/dto"
	"godevflow/backend/internal/limits"
	"godevflow/backend/internal/middleware"
	"godevflow/backend/internal/repository"
	"godevflow/backend/internal/service"
	"godevflow/backend/internal/storage"
	"godevflow/backend/internal/store"
	"godevflow/backend/internal/usecase"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/lib/pq"
	"golang.org/x/crypto/bcrypt"
)

type API struct {
	postgres        *store.Postgres
	jwtSecret       string
	files           *storage.Local
	vmService       *service.VirtualMachineService
	invitations     *usecase.Invitations
	loginGuard      *LoginGuard
	corsOrigin      string
	sharedLimits    *limits.Redis
	operationLimits limits.Limiter
	policy          *authz.Policy
	workspace       *store.Workspace
}

func (a *API) audit(ctx context.Context, claims jwt.MapClaims, action, entity, entityID string) {
	slog.InfoContext(ctx, "business operation", "user_id", claimString(claims, "sub"), "action", action, "entity", entity, "record_id", entityID)
}

func New(postgres *store.Postgres, jwtSecret string, files *storage.Local, corsOrigin string, policy *authz.Policy, shared ...*limits.Redis) http.Handler {
	api := &API{postgres: postgres, jwtSecret: jwtSecret, files: files, invitations: usecase.NewInvitations(postgres), loginGuard: NewLoginGuard(), policy: policy, vmService: service.NewVirtualMachineService(repository.NewVirtualMachineRepository(postgres), service.SSHCommandRunner{})}
	api.corsOrigin = corsOrigin
	api.operationLimits = limits.NewLocal(10000)

	if len(shared) > 0 {
		api.sharedLimits = shared[0]

		if shared[0] != nil {
			api.operationLimits = shared[0]
		}
	}

	return api.csrfProtected(api.workspaceRouter(api.router()))
}

func (api *API) router() http.Handler {
	mux := gin.New()
	mux.Use(httpContract)
	mux.Use(func(c *gin.Context) {
		defer func() {

			if recover() != nil {
				slog.Error("handler panic", "request_id", c.Writer.Header().Get("X-Request-ID"))

				if !c.Writer.Written() {
					writeError(c.Writer, statusInternalServerError, "internal server error")
				}

				c.Abort()
			}
		}()
		c.Next()
	})
	mux.Any("/healthz", gin.WrapF(api.health))
	mux.Any("/readyz", gin.WrapF(api.ready))
	limitedAuth := middleware.RateLimit(10, time.Minute, http.HandlerFunc(api.auth))
	routes := mux.Group("/api")
	wrap := func(handler func(*API, http.ResponseWriter, *http.Request)) gin.HandlerFunc {
		return gin.WrapH(http.StripPrefix("/api", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current := api

			if scoped, ok := r.Context().Value(workspaceAPIKey{}).(*API); ok {
				current = scoped
			}

			handler(current, w, r)
		})))
	}
	routes.Any("/auth/*path", wrap(func(api *API, w http.ResponseWriter, r *http.Request) {

		if r.URL.Path == "/auth/me" || r.URL.Path == "/auth/logout" {
			api.auth(w, r)
			return
		}

		if api.sharedLimits != nil {
			api.auth(w, r)
			return
		}

		limitedAuth.ServeHTTP(w, r)
	}))
	routes.Any("/profiles/*path", wrap((*API).profile))
	routes.Any("/features", wrap((*API).featureAvailability))
	routes.Any("/database/schema", wrap((*API).databaseSchema))
	routes.Any("/database/query", wrap((*API).databaseQuery))
	routes.Any("/me/*path", wrap((*API).selfService))
	routes.Any("/notifications", wrap((*API).notifications))
	routes.Any("/notifications/*path", wrap((*API).notifications))
	routes.Any("/virtual-machines", wrap((*API).virtualMachines))
	routes.Any("/virtual-machines/:id", wrap((*API).virtualMachines))
	routes.Any("/virtual-machines/:id/:action", wrap((*API).virtualMachineAction))
	routes.Any("/releases", wrap((*API).entity))
	routes.Any("/projects/:id/repositories", wrap((*API).addRepository))
	routes.Any("/projects/:id/time-report", wrap((*API).projectTimeReport))
	routes.Any("/projects", wrap((*API).entity))
	routes.Any("/projects/:id", wrap((*API).entity))
	routes.Any("/releases/:id", wrap((*API).entity))
	routes.Any("/releases/:id/:action", wrap((*API).releaseAction))
	routes.Any("/files", wrap((*API).upload))
	routes.Any("/files/*path", wrap((*API).file))
	routes.Any("/:entity", wrap((*API).entity))
	routes.Any("/:entity/*path", wrap((*API).entity))
	routes.Any("/config/integrations", wrap((*API).integrations))
	routes.Any("/config/integrations/*path", wrap((*API).integrations))
	routes.Any("/records/*path", wrap((*API).backendRecord))
	routes.Any("/integrations/*path", wrap((*API).integrationAction))
	routes.Any("/webhooks/*path", wrap((*API).integrationWebhook))

	return mux
}

func (a *API) upload(w http.ResponseWriter, r *http.Request) {
	_, err := a.claims(r)

	if err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	if r.Method != http.MethodPost {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 25<<20)
	file, header, err := r.FormFile("file")

	if r.MultipartForm != nil {
		defer func() {

			if err := r.MultipartForm.RemoveAll(); err != nil {
				slog.Warn("multipart cleanup failed", "error", err)
			}
		}()
	}

	if err != nil {
		writeError(w, statusBadRequest, "Файл не передан или превышает 25 МБ")
		return
	}

	defer closer.Close("file", file)
	allowed := map[string]bool{"image/png": true, "image/jpeg": true, "application/pdf": true, "text/plain": true, "application/zip": true}
	declared, _, err := mime.ParseMediaType(header.Header.Get("Content-Type"))

	if err != nil {
		writeError(w, statusUnsupportedMediaType, "unsupported file type")
		return
	}

	var sample [512]byte
	n, readErr := file.Read(sample[:])

	if readErr != nil && readErr != io.EOF {
		writeError(w, statusBadRequest, "Не удалось прочитать файл")
		return
	}

	detected, _, err := mime.ParseMediaType(http.DetectContentType(sample[:n]))

	if err != nil {
		writeError(w, statusUnsupportedMediaType, "unsupported file type")
		return
	}

	extensions := map[string]string{".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".pdf": "application/pdf", ".txt": "text/plain", ".zip": "application/zip"}

	if !allowed[declared] || detected != declared || extensions[strings.ToLower(filepath.Ext(header.Filename))] != declared {
		writeError(w, http.StatusUnsupportedMediaType, "unsupported file type")
		return
	}

	if _, err = file.Seek(0, io.SeekStart); err != nil {
		writeError(w, statusBadRequest, "Не удалось прочитать файл")
		return
	}

	lease, err := a.postgres.ReserveResource(r.Context(), "upload", header.Size)

	if err != nil {
		writeStoreError(w, err)
		return
	}

	defer a.postgres.ReleaseResource(lease)
	result, err := a.files.SavePart(r.Context(), file, header)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	err = a.postgres.CommitUpload(r.Context(), lease, result)

	if err != nil {
		fileURI, ok := result["file_uri"].(string)

		if !ok || fileURI == "" {
			writeError(w, statusInternalServerError, "Не удалось определить сохранённый файл")
			return
		}

		if cleanupErr := os.Remove(filepath.Join(a.files.Root, filepath.Base(fileURI))); cleanupErr != nil {
			slog.Warn("upload cleanup failed", "error", cleanupErr)
		}

		writeInternalError(w, err)
		return
	}

	writeJSON(w, 201, result)
}

func (a *API) file(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	uri := strings.TrimPrefix(r.URL.Path, "/files/")

	if uri == "" || uri != filepath.Base(uri) || strings.ContainsAny(uri, `/\\`) || !a.canReadFile(r, claims, uri) {
		writeError(w, statusNotFound, "file not found")
		return
	}

	root, err := os.OpenRoot(a.files.Root)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	defer closer.Close("upload root", root)
	info, err := root.Lstat(uri)

	if err != nil || !info.Mode().IsRegular() {
		writeError(w, statusNotFound, "file not found")
		return
	}

	file, err := root.Open(uri)

	if err != nil {
		writeError(w, statusNotFound, "file not found")
		return
	}

	defer closer.Close("file", file)
	opened, err := file.Stat()

	if err != nil || !opened.Mode().IsRegular() || !os.SameFile(info, opened) {
		writeError(w, statusNotFound, "file not found")
		return
	}

	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Security-Policy", "sandbox; default-src 'none'")
	w.Header().Set("Content-Disposition", "attachment")
	w.Header().Set("Cache-Control", "private, no-store")
	http.ServeContent(w, r, uri, info.ModTime(), file)
}

func (a *API) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, dto.StatusResponse{Status: "ok"})
}

func (a *API) ready(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()

	if err := a.postgres.Pool.PingContext(ctx); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, dto.StatusResponse{Status: "postgres unavailable"})
		return
	}

	if a.postgres.Runtime != nil {
		if err := a.postgres.Runtime.PingContext(ctx); err != nil {
			writeJSON(w, http.StatusServiceUnavailable, dto.StatusResponse{Status: "runtime postgres unavailable"})
			return
		}
	}

	if a.sharedLimits != nil {
		if err := a.sharedLimits.Client.Ping(ctx).Err(); err != nil {
			writeJSON(w, http.StatusServiceUnavailable, dto.StatusResponse{Status: "redis unavailable"})
			return
		}
	}

	writeJSON(w, http.StatusOK, dto.StatusResponse{Status: "ready"})
}

var restrictedReadEntities = map[string]bool{
	"project-invites":    true,
	"audit-logs":         true,
	"integration-events": true,
}

func (a *API) roleOf(r *http.Request) string {
	claims, err := a.claims(r)

	if err != nil {
		return ""
	}

	return claimString(claims, "role")
}

func inScope(scope map[string]string, item map[string]any) bool {

	if userID, ok := scope["__request_user_id"]; ok {
		return item["requester_id"] == userID || (item["recipient_email"] == scope["__request_email"] && item["approver_role"] == scope["__request_role"])
	}

	for key, want := range scope {
		if key == "__streams" {
			value, _ := item["stream"].(string)

			if !slices.Contains(strings.Split(want, ","), value) {
				return false
			}

			continue
		}

		if value, _ := item[key].(string); value != want {
			return false
		}
	}

	return true
}

func (a *API) ownsScoped(ctx context.Context, entity, id string, scope map[string]string) bool {

	_, err := a.postgres.Get(ctx, entity, id, scope)

	return err == nil
}

func (a *API) itemInScope(ctx context.Context, entity string, item map[string]any, scope map[string]string) bool {
	if _, restricted := scope[store.ParentStream]; restricted {
		id, _ := item["id"].(string)
		return a.ownsScoped(ctx, entity, id, scope)
	}

	if stream, ok := scope["__assignee_stream"]; ok && (entity == "test-cases" || entity == "defects") {
		name, _ := item["assignee_id"].(string)
		var exists bool

		if err := a.postgres.Pool.QueryRowxContext(ctx, `select exists(select 1 from team_members m where id::text=$1 and stream=any(string_to_array($2,',')))`, name, stream).Scan(&exists); err != nil {
			return false
		}

		return exists
	}

	if stream, ok := scope["__owner_stream"]; ok && entity == "documents" {
		name, _ := item["owner_id"].(string)
		var exists bool

		if err := a.postgres.Pool.QueryRowxContext(ctx, `select exists(select 1 from team_members m where id::text=$1 and `+store.MemberStreamCondition("m", "$2")+`)`, name, stream).Scan(&exists); err != nil {
			return false
		}

		return exists
	}

	return inScope(scope, item)
}

func (a *API) entity(w http.ResponseWriter, r *http.Request) {
	claims, authErr := a.claims(r)

	if authErr != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	if !store.HasEntity(strings.Split(strings.Trim(r.URL.Path, "/"), "/")[0]) {
		writeError(w, http.StatusNotFound, "not found")
		return
	}

	entityName := strings.Split(strings.Trim(r.URL.Path, "/"), "/")[0]

	if reason := unavailableWrite(entityName, r.Method, nil); reason != "" {
		writeError(w, http.StatusServiceUnavailable, reason)
		return
	}

	role := claimString(claims, "role")
	scope := a.entityScope(entityName, claims, role)

	if restrictedReadEntities[entityName] && entityName != "integration-events" && !a.policy.CanRead(role, entityName) {
		writeError(w, http.StatusForbidden, "forbidden")
		return
	}

	if r.Method != http.MethodGet && !a.policy.CanWrite(role, entityName) {
		writeError(w, statusForbidden, "forbidden")
		return
	}

	parts := strings.Split(strings.Trim(r.URL.Path, "/"), "/")

	if len(parts) == 0 || len(parts) > 2 || parts[0] == "" {
		writeError(w, statusNotFound, "entity is required")
		return
	}

	entity, id := parts[0], ""

	if r.Method != http.MethodGet && (entity != "virtual-machines" || r.Method != http.MethodDelete) {
		if _, writable := entityWriteFields[entity]; !writable {
			writeError(w, statusForbidden, "use the dedicated operation for this entity")
			return
		}
	}

	if len(parts) > 1 {
		id = parts[1]
	}

	ctx := r.Context()

	if entity == "integration-events" {
		if r.Method != http.MethodGet {
			writeError(w, 403, "events are server-managed")
			return
		}

		if id != "" && id != "count" {
			item, err := a.postgres.Get(ctx, entity, id)

			if err != nil {
				writeStoreError(w, err)
				return
			}

			source, _ := item["source"].(string)

			if !a.integrationAllowed(ctx, source, "read") {
				writeError(w, 403, "forbidden")
				return
			}

			writeJSON(w, 200, item)
			return
		}

		source := r.URL.Query().Get("source")

		if !integrationKeys[source] || !a.integrationAllowed(ctx, source, "read") {
			writeError(w, 403, "select an allowed integration source")
			return
		}

		scope = map[string]string{"source": source}
	}

	switch r.Method {
	case http.MethodGet:
		if id == "count" {
			filter := map[string]string{}

			for key, values := range r.URL.Query() {
				if !strings.HasPrefix(key, "__") && key != "sort" && key != "limit" && key != "page" && key != "page_size" && len(values) > 0 {
					filter[key] = values[0]
				}
			}

			for key, value := range scope {
				filter[key] = value
			}

			_, total, err := a.postgres.ListPage(ctx, entity, filter, 1, 1, "")

			if err != nil {
				writeInternalError(w, err)
				return
			}

			writeJSON(w, 200, map[string]int{"count": total})
			return
		}

		if id != "" {
			item, err := a.postgres.Get(ctx, entity, id, scope)

			if err != nil {
				writeStoreError(w, err)
				return
			}

			writeJSON(w, 200, item)
			return
		}
		filter := map[string]string{}

		for key, values := range r.URL.Query() {
			if !strings.HasPrefix(key, "__") && key != "sort" && key != "limit" && key != "page" && key != "page_size" && len(values) > 0 {
				filter[key] = values[0]
			}
		}

		for key, value := range scope {
			filter[key] = value
		}
		page := 1
		pageSize := 50

		if value, parseErr := strconv.Atoi(r.URL.Query().Get("page")); parseErr == nil && value > 0 {
			page = value
		}

		if value, parseErr := strconv.Atoi(r.URL.Query().Get("limit")); parseErr == nil && value > 0 {
			pageSize = value
		}

		if value, parseErr := strconv.Atoi(r.URL.Query().Get("page_size")); parseErr == nil && value > 0 {
			pageSize = value
		}

		if pageSize > 500 {
			pageSize = 500
		}
		sort := r.URL.Query().Get("sort")
		items, total, err := a.postgres.ListPage(ctx, entity, filter, page, pageSize, sort)

		if err != nil {
			writeInternalError(w, err)
			return
		}
		writeJSON(w, 200, dto.PageResponse{Items: items, Total: total, Page: page, PageSize: pageSize})
	case http.MethodPost:
		if id != "" {
			writeError(w, statusBadRequest, "use collection URL to create a record")
			return
		}
		data, err := decodeMap(r)

		if err != nil {
			writeError(w, statusBadRequest, err.Error())
			return
		}
		if reason := unavailableWrite(entity, r.Method, data); reason != "" {
			writeError(w, http.StatusServiceUnavailable, reason)
			return
		}
		if !validEntityFields(entity, data) {
			writeError(w, statusValidationError, "unknown or server-managed field")
			return
		}
		if !validateProjectFields(w, entity, data) {
			return
		}
		if err := a.setRecordActor(ctx, entity, claims, data); err != nil {
			writeInternalError(w, err)
			return
		}

		for key, value := range scope {
			data[key] = value
		}
		if streams := scope["__streams"]; streams != "" {
			if _, supplied := data["stream"]; !supplied {
				data["stream"] = strings.Split(streams, ",")[0]
			}
		}
		stripClientOwnedFields(entity, data)
		if !a.validScopeAssignment(ctx, entity, data, scope) {
			writeError(w, statusForbidden, "record assignment is outside your scope")
			return
		}

		if entity == "test-runs" && !a.validateTestRun(w, r, "", data) {
			return
		}

		if entity == "access-requests" {
			data["requester_id"] = claims["sub"]
			var name string

			if err := a.postgres.Pool.QueryRowxContext(ctx, `select coalesce(full_name,'') from users where id=$1`, claims["sub"]).Scan(&name); err != nil {
				writeError(w, statusInternalServerError, "Не удалось определить заявителя")
				return
			}

			var eligible bool

			if err := a.postgres.Pool.GetContext(ctx, &eligible, `select exists(select 1 from workspace_members m join users u on u.id=m.user_id where m.workspace_id=current_workspace() and m.role in ('owner','admin') and u.email=$1 and u.id<>$2)`, data["recipient_email"], claims["sub"]); err != nil {
				writeInternalError(w, err)
				return
			}

			if !eligible {
				writeError(w, statusValidationError, "Выберите другого владельца или администратора своего пространства")
				return
			}

			data["requester_name"], data["status"], data["approver_role"] = name, "pending", workspacePolicyRole
			delete(data, "decision_note")
			delete(data, "decided_at")
		}

		if !a.validFileReferences(r, claims, data) {
			writeError(w, statusForbidden, "Недоступное вложение")
			return
		}
		item, err := a.postgres.Save(ctx, entity, "", data, true, scope)

		if err != nil {
			writeStoreError(w, err)
			return
		}
		a.audit(ctx, claims, "create", entity, fmt.Sprint(item["id"]))
		writeJSON(w, 201, item)
	case http.MethodPatch:
		if entity == "access-requests" && !a.policy.Allows(claimString(claims, "role"), "access-requests.manage-all") {
			current, err := a.postgres.Get(ctx, entity, id)

			if err != nil || current["recipient_email"] != claims["email"] || current["approver_role"] != claims["role"] || current["requester_id"] == claims["sub"] {
				writeError(w, statusForbidden, "Изменение решения недоступно")
				return
			}
		}

		if id == "" {
			writeError(w, statusBadRequest, "id is required")
			return
		}

		if !a.ownsScoped(ctx, entity, id, scope) {
			writeError(w, statusNotFound, "record not found")
			return
		}
		if !a.canEditWorklog(r, entity, id, claimString(claims, "member_id")) {
			writeError(w, statusForbidden, "Можно изменять только собственные записи времени")
			return
		}
		data, err := decodeMap(r)

		if err != nil {
			writeError(w, statusBadRequest, err.Error())
			return
		}
		if !validEntityFields(entity, data) {
			writeError(w, statusValidationError, "unknown or server-managed field")
			return
		}
		if !validateProjectFields(w, entity, data) {
			return
		}

		for key, value := range scope {
			data[key] = value
		}
		stripClientOwnedFields(entity, data)
		if !a.validScopeAssignment(ctx, entity, data, scope) {
			writeError(w, statusForbidden, "record assignment is outside your scope")
			return
		}

		if entity == "test-runs" && !a.validateTestRun(w, r, id, data) {
			return
		}

		if !a.validFileReferences(r, claims, data) {
			writeError(w, statusForbidden, "Недоступное вложение")
			return
		}

		if entity == "access-requests" {
			if !a.policy.Allows(role, "access-requests.approve") {
				writeError(w, 403, "forbidden")
				return
			}

			status, _ := data["status"].(string)

			if status != "approved" && status != "rejected" {
				writeError(w, statusValidationError, "Выберите решение по заявке")
				return
			}

			tag, err := a.postgres.Pool.ExecContext(ctx, `update access_requests set status=$2,decision_note=$3,decided_at=now() where id=$1 and status='pending' and requester_id<>$6 and recipient_email=$5 and approver_role=$4`, id, status, data["decision_note"], claims["role"], claims["email"], claims["sub"])

			if err != nil {
				writeError(w, statusInternalServerError, "Не удалось сохранить решение")
				return
			}

			count, err := tag.RowsAffected()

			if err != nil {
				writeStoreError(w, err)
				return
			}

			if count != 1 {
				writeError(w, statusConflict, "Заявка уже рассмотрена")
				return
			}

			item, err := a.postgres.Get(ctx, entity, id)

			if err != nil {
				writeError(w, statusInternalServerError, "Не удалось прочитать решение")
				return
			}

			writeJSON(w, 200, item)
			return
		}
		item, err := a.postgres.Save(ctx, entity, id, data, false, scope)

		if err != nil {
			writeStoreError(w, err)
			return
		}
		a.audit(ctx, claims, "update", entity, id)
		writeJSON(w, 200, item)
	case http.MethodDelete:
		if !a.canEditWorklog(r, entity, id, claimString(claims, "member_id")) {
			writeError(w, statusForbidden, "Можно удалять только собственные записи времени")
			return
		}
		if id == "" {
			writeError(w, statusBadRequest, "id is required")
			return
		}

		if !a.ownsScoped(ctx, entity, id, scope) {
			writeError(w, statusNotFound, "record not found")
			return
		}

		if err := a.postgres.Delete(ctx, entity, id, scope); err != nil {
			writeStoreError(w, err)
			return
		}
		a.audit(ctx, claims, "delete", entity, id)
		w.WriteHeader(http.StatusNoContent)
	default:
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
	}
}

func (a *API) auth(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/auth/")
	method := http.MethodPost

	if path == "me" || (strings.HasPrefix(path, "invite/") && !strings.HasSuffix(path, "/accept")) {
		method = http.MethodGet
	}

	if r.Method != method {
		w.Header().Set("Allow", method)
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)

	if strings.HasPrefix(path, "invite/") && strings.HasSuffix(path, "/accept") {
		a.acceptInvite(w, r, strings.TrimSuffix(strings.TrimPrefix(path, "invite/"), "/accept"))
		return
	}

	if path == "logout" {
		claims, err := a.claims(r)

		if err != nil {
			writeError(w, statusUnauthorized, "unauthorized")
			return
		}

		if _, err := a.postgres.Pool.ExecContext(r.Context(), `update users set auth_version=auth_version+1 where id=$1`, claims["sub"]); err != nil {
			writeInternalError(w, err)
			return
		}

		a.clearSessionCookie(w)
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if path == "me" {
		claims, err := a.claims(r)

		if err != nil {
			writeError(w, statusUnauthorized, "unauthorized")
			return
		}

		var email, name, role string

		if err = a.postgres.Pool.QueryRowxContext(r.Context(), `select email,coalesce(full_name,''),platform_role from users where id=$1`, claims["sub"]).Scan(&email, &name, &role); err != nil {
			writeError(w, statusUnauthorized, "unauthorized")
			return
		}

		csrf := ""

		if cookie, err := r.Cookie(sessionCookie); err == nil {
			csrf = a.csrfToken(cookie.Value)
		}

		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, 200, map[string]any{"id": claims["sub"], "email": email, "full_name": name, "role": role, "csrf_token": csrf})
		return
	}

	if strings.HasPrefix(path, "invite/") && r.Method == http.MethodGet {
		token := strings.TrimPrefix(path, "invite/")
		hash := sha256.Sum256([]byte(token))
		var raw json.RawMessage
		err := a.postgres.Pool.GetContext(r.Context(), &raw, `select jsonb_build_object('workspace_id',w.id,'workspace_name',w.name,'role',i.role,'email',i.email,'project_id',i.project_id,'expires_at',i.expires_at) from workspace_invites i join workspaces w on w.id=i.workspace_id where i.token_hash=$1 and i.status='pending' and i.expires_at>now()`, hex.EncodeToString(hash[:]))

		if err != nil {
			writeError(w, http.StatusNotFound, "invite not found")
			return
		}

		writeJSON(w, http.StatusOK, raw)
		return
	}

	if path == "change-password" {
		claims, err := a.claims(r)

		if err != nil {
			writeError(w, statusUnauthorized, "unauthorized")
			return
		}

		var input dto.ChangePasswordRequest

		if decodeJSON(w, r, &input) != nil || len(input.Next) < 8 || len(input.Next) > 72 {
			writeError(w, statusBadRequest, "invalid password")
			return
		}

		var hash string

		if err = a.postgres.Pool.QueryRowxContext(r.Context(), `select password_hash from users where id=$1`, claims["sub"]).Scan(&hash); err != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(input.Current)) != nil {
			writeError(w, statusUnauthorized, "current password is invalid")
			return
		}

		newHash, err := bcrypt.GenerateFromPassword([]byte(input.Next), bcrypt.DefaultCost)

		if err != nil {
			writeInternalError(w, err)
			return
		}

		if err = a.postgres.ChangePassword(r.Context(), claimString(claims, "sub"), hash, string(newHash)); err != nil {
			writeStoreError(w, err)
			return
		}

		a.clearSessionCookie(w)
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if path == "forgot-password" {
		var input struct {
			Email string `json:"email"`
		}

		if err := decodeJSON(w, r, &input); err != nil || strings.TrimSpace(input.Email) == "" {
			writeError(w, statusValidationError, "Укажите почту")
			return
		}

		input.Email = strings.TrimSpace(input.Email)
		address, err := mail.ParseAddress(input.Email)

		if err != nil || address.Address != input.Email {
			writeError(w, statusValidationError, "Укажите корректную почту")
			return
		}

		if os.Getenv("SMTP_HOST") == "" || os.Getenv("SMTP_FROM") == "" {
			writeError(w, http.StatusServiceUnavailable, "Восстановление пароля временно недоступно")
			return
		}

		tokenBytes := make([]byte, 32)

		if _, err := rand.Read(tokenBytes); err != nil {
			writeError(w, statusInternalServerError, "Не удалось создать ссылку восстановления")
			return
		}

		token := hex.EncodeToString(tokenBytes)
		hash := sha256.Sum256([]byte(token))

		if _, err := a.postgres.Pool.ExecContext(r.Context(), `insert into password_reset_tokens(user_id,token_hash,expires_at) select id,$2,now()+interval '30 minutes' from users where lower(email)=lower($1)`, strings.TrimSpace(input.Email), hex.EncodeToString(hash[:])); err != nil {
			writeInternalError(w, err)
			return
		}

		if err := a.sendResetEmail(r.Context(), input.Email, token); err != nil {
			slog.Error("password reset email failed", "error", err)
		}

		response := map[string]any{"message": "Если аккаунт существует, ссылка восстановления создана"}

		writeJSON(w, 200, response)
		return
	}

	if path == "reset-password" {
		var input dto.ResetPasswordRequest

		if err := decodeJSON(w, r, &input); err != nil || len(input.Password) < 8 || len(input.Password) > 72 || input.Token == "" {
			writeError(w, statusValidationError, "invalid reset request")
			return
		}

		hash := sha256.Sum256([]byte(input.Token))
		newHash, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)

		if err != nil {
			writeError(w, statusInternalServerError, "password hashing failed")
			return
		}

		if err = a.postgres.ResetPassword(r.Context(), hex.EncodeToString(hash[:]), string(newHash)); err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				writeError(w, statusValidationError, "Ссылка восстановления недействительна или уже использована")
			} else {
				writeInternalError(w, err)
			}

			return
		}

		writeJSON(w, 200, map[string]any{"message": "Пароль изменён"})
		return
	}

	if path != "login" && path != "register" {
		writeError(w, statusNotFound, "auth route not found")
		return
	}

	var input dto.AuthRequest

	if decodeJSON(w, r, &input) != nil {
		writeError(w, statusBadRequest, "invalid JSON")
		return
	}

	input.Email = strings.ToLower(strings.TrimSpace(input.Email))

	if path == "register" {
		address, err := mail.ParseAddress(input.Email)

		if err != nil || address.Address != input.Email {
			writeError(w, statusValidationError, "Укажите корректный адрес почты")
			return
		}

		input.FullName = strings.TrimSpace(input.FullName)
	}

	if input.Email == "" || len(input.Password) == 0 || len(input.Password) > 72 || (path == "register" && len(input.Password) < 8) {
		writeError(w, statusValidationError, "Укажите почту и пароль от 8 до 72 байт")
		return
	}

	if path == "login" {
		var id, email, name, role, hash string
		var authVersion int64

		if a.sharedLimits != nil {
			allowed, limitErr := a.sharedLimits.Allow(r.Context(), "login", input.Email, loginMaxFailures, loginLockWindow)

			if limitErr != nil {
				writeError(w, statusServiceUnavailable, "login limiter unavailable")
				return
			}

			if !allowed {
				w.Header().Set("Retry-After", "900")
				writeError(w, statusRateLimited, "too many login attempts")
				return
			}
		} else if a.loginGuard.Blocked(input.Email) {
			w.Header().Set("Retry-After", "900")
			writeError(w, statusRateLimited, "too many login attempts")
			return
		}

		err := a.postgres.Pool.QueryRowxContext(r.Context(), `select id,email,coalesce(full_name,''),platform_role,password_hash,auth_version from users where email=$1`, input.Email).Scan(&id, &email, &name, &role, &hash, &authVersion)

		if err != nil {
			hash = dummyPasswordHash
		}

		if bcrypt.CompareHashAndPassword([]byte(hash), []byte(input.Password)) != nil || err != nil {
			a.loginGuard.Fail(input.Email)
			writeError(w, statusUnauthorized, "invalid credentials")
			return
		}

		a.loginGuard.Reset(input.Email)
		signed, err := a.token(id, email, role, authVersion)

		if err != nil {
			writeError(w, statusInternalServerError, "token signing failed")
			return
		}

		a.setSessionCookie(w, signed)
		writeJSON(w, 200, map[string]any{"csrf_token": a.csrfToken(signed), "user": dto.UserResponse{ID: id, Email: email, FullName: name, Role: role}})
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(input.Password), bcrypt.DefaultCost)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	id, workspace, err := a.postgres.RegisterWorkspace(r.Context(), input.Email, input.FullName, string(hash), input.WorkspaceType, input.CompanyName, input.InviteToken)

	if err != nil {
		writeWorkspaceError(w, err)
		return
	}

	role := "user"
	signed, err := a.token(id, input.Email, role, 0)

	if err != nil {
		writeError(w, statusInternalServerError, "token signing failed")
		return
	}

	a.setSessionCookie(w, signed)
	writeJSON(w, 201, map[string]any{"csrf_token": a.csrfToken(signed), "user": dto.UserResponse{ID: id, Email: input.Email, FullName: input.FullName, Role: role}, "workspace": workspace})
}

func (a *API) profile(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	userID := strings.Trim(strings.TrimPrefix(r.URL.Path, "/profiles/"), "/")

	subject := claimString(claims, "sub")

	if userID == "" || userID == "me" {
		userID = subject
	}

	if _, parseErr := uuid.Parse(userID); parseErr != nil {
		writeError(w, statusNotFound, "not found")
		return
	}

	if userID != subject && !a.policy.Allows(claimString(claims, "role"), "profiles.view-all") {
		writeError(w, statusForbidden, "forbidden")
		return
	}

	switch r.Method {
	case http.MethodGet:
		profile, err := a.postgres.GetProfile(r.Context(), userID)

		if errors.Is(err, sql.ErrNoRows) {
			writeJSON(w, http.StatusOK, store.Profile{UserID: userID, Metadata: map[string]any{}})
			return
		}
		if err != nil {
			writeInternalError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, profile)
	case http.MethodPut:
		var input store.Profile

		if err := decodeJSON(w, r, &input); err != nil {
			writeError(w, http.StatusBadRequest, "invalid JSON")
			return
		}
		input.UserID = userID

		if input.PhotoURI != "" && !a.canReadFile(r, claims, input.PhotoURI) {
			writeError(w, statusForbidden, "Недоступное вложение")
			return
		}

		if input.Metadata == nil {
			input.Metadata = map[string]any{}
		}
		profile, err := a.postgres.SaveProfile(r.Context(), input)

		if err != nil {
			writeError(w, statusInternalServerError, "profile save failed")
			return
		}
		writeJSON(w, http.StatusOK, profile)
	default:
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
	}
}

func (a *API) integrations(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	if r.Method == http.MethodGet {
		items, err := a.postgres.IntegrationConfigs(r.Context())

		if err != nil {
			writeInternalError(w, err)
			return
		}

		for _, key := range []string{"jenkins", "kafka", "n8n"} {
			found := false

			for _, item := range items {
				if item.IntegrationKey == key {
					found = true
					break
				}
			}

			if !found {
				items = append(items, store.IntegrationConfig{IntegrationKey: key, Status: "disconnected"})
			}
		}

		visible := []map[string]any{}

		for _, item := range items {
			read := a.integrationAllowed(r.Context(), item.IntegrationKey, "read")
			test := a.integrationAllowed(r.Context(), item.IntegrationKey, "test")
			execute := a.integrationAllowed(r.Context(), item.IntegrationKey, "execute")
			configure := a.integrationAllowed(r.Context(), item.IntegrationKey, "configure")

			if !read && !test && !execute && !configure {
				continue
			}

			policy, err := a.integrationAccess(r.Context(), item.IntegrationKey)

			if errors.Is(err, sql.ErrNoRows) {
				policy = integrationAccess{Resources: []string{}}
				err = nil
			}

			if err != nil {
				writeInternalError(w, err)
				return
			}

			raw, _ := json.Marshal(item)
			row := map[string]any{}
			_ = json.Unmarshal(raw, &row)
			row["access_policy"] = policy
			row["permissions"] = map[string]bool{"read": read, "test": test, "execute": execute, "configure": configure}
			visible = append(visible, row)
		}

		writeJSON(w, 200, map[string]any{"items": visible})
		return
	}

	if r.Method != http.MethodPut {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	if role := claimString(claims, "role"); !a.policy.Allows(role, "integrations.configure") {
		writeError(w, http.StatusForbidden, "forbidden")
		return
	}

	parts := strings.Split(strings.Trim(r.URL.Path, "/"), "/")

	if len(parts) != 3 || parts[2] == "" {
		writeError(w, statusBadRequest, "integration key is required")
		return
	}

	key := parts[2]

	if key != "jenkins" && key != "kafka" && key != "n8n" {
		writeError(w, statusNotFound, "unknown integration")
		return
	}

	var input struct {
		BaseURL       string             `json:"base_url"`
		Enabled       bool               `json:"enabled"`
		Username      string             `json:"username"`
		Token         string             `json:"token"`
		WebhookSecret string             `json:"webhook_secret"`
		AccessPolicy  *integrationAccess `json:"access_policy"`
	}

	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, statusBadRequest, "invalid JSON")
		return
	}

	input.BaseURL = strings.TrimSpace(input.BaseURL)

	if input.AccessPolicy != nil && input.AccessPolicy.validate(key) != nil {
		writeError(w, 422, "Некорректные роли или разрешённые ресурсы")
		return
	}

	if input.BaseURL != "" && !strings.HasPrefix(input.BaseURL, "https://") {
		writeError(w, statusValidationError, "Адрес интеграции должен использовать HTTPS")
		return
	}

	if (input.Enabled || input.BaseURL != "") && validateIntegrationURL(input.BaseURL) != nil {
		writeError(w, statusValidationError, "invalid integration URL")
		return
	}

	tx, err := a.postgres.Pool.BeginTxx(r.Context(), nil)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	defer closer.Rollback("configure integration", tx.Rollback)
	_, err = a.postgres.ConfigureIntegration(r.Context(), tx, key, input.BaseURL, input.Enabled, strings.TrimSpace(input.Username), strings.TrimSpace(input.Token), strings.TrimSpace(input.WebhookSecret))

	if err != nil {
		writeInternalError(w, err)
		return
	}

	response := map[string]any{"integration_key": key, "base_url": input.BaseURL, "enabled": input.Enabled, "status": "pending"}

	if input.AccessPolicy != nil {
		raw, err := json.Marshal(input.AccessPolicy)

		if err != nil {
			writeInternalError(w, err)
			return
		}

		if _, err = tx.ExecContext(r.Context(), `update integration_configs set access_policy=$2::jsonb where integration_key=$1`, key, string(raw)); err != nil {
			writeInternalError(w, err)
			return
		}
	}

	if err := tx.Commit(); err != nil {
		writeInternalError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, response)
}

func (a *API) backendRecord(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	parts := strings.Split(strings.Trim(r.URL.Path, "/"), "/")

	if len(parts) != 3 {
		writeError(w, statusBadRequest, "entity and id are required")
		return
	}

	entity, id := parts[1], parts[2]

	if entity == "notifications" {
		writeError(w, statusMethodNotAllowed, "Используйте личное состояние записи")
		return
	}

	role := claimString(claims, "role")

	if entity == "access-requests" && !a.policy.Allows(role, "access-requests.manage-all") {
		writeError(w, statusForbidden, "forbidden")
		return
	}

	if !a.policy.CanWrite(role, entity) {
		writeError(w, statusForbidden, "forbidden")
		return
	}

	if !store.HasEntity(entity) {
		writeError(w, statusNotFound, "record not found")
		return
	}

	if _, err := uuid.Parse(id); err != nil {
		writeError(w, statusBadRequest, "invalid record id")
		return
	}

	if !store.CanArchive(entity) {
		writeError(w, statusMethodNotAllowed, "Архивирование этой сущности недоступно")
		return
	}

	if r.Method != http.MethodPost {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	var input struct {
		Archived bool `json:"archived"`
	}

	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, statusBadRequest, "invalid JSON")
		return
	}

	if err := a.postgres.Archive(r.Context(), entity, id, input.Archived, a.entityScope(entity, claims, claimString(claims, "role"))); err != nil {
		writeStoreError(w, err)
		return
	}

	a.audit(r.Context(), claims, "archive", entity, id)
	writeJSON(w, 200, map[string]any{"entity": entity, "id": id, "archived": input.Archived})
}

func (a *API) token(id, email, role string, authVersion int64) (string, error) {
	now := time.Now()
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub":   id,
		"email": email,
		"role":  role,
		"ver":   authVersion,
		"iat":   now.Unix(),
		"nbf":   now.Unix(),
		"exp":   now.Add(tokenLifetime).Unix(),
	})

	return token.SignedString([]byte(a.jwtSecret))
}

func (a *API) claims(r *http.Request) (jwt.MapClaims, error) {
	raw := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")

	if cookie, err := r.Cookie(sessionCookie); err == nil {
		raw = cookie.Value
	}

	if raw == "" {
		return nil, errors.New("missing token")
	}

	token, err := jwt.Parse(raw, func(token *jwt.Token) (any, error) {

		if token.Method != jwt.SigningMethodHS256 {
			return nil, errors.New("invalid method")
		}

		return []byte(a.jwtSecret), nil
	}, jwt.WithExpirationRequired(), jwt.WithJSONNumber())

	if err != nil || !token.Valid {
		return nil, errors.New("invalid token")
	}

	claims, ok := token.Claims.(jwt.MapClaims)

	if !ok {
		return nil, errors.New("invalid claims")
	}

	subject := claimString(claims, "sub")
	var role, email string
	var authVersion int64

	if subject == "" || a.postgres == nil {
		return nil, errors.New("invalid subject")
	}

	if err := a.postgres.Pool.QueryRowxContext(r.Context(), `select platform_role,email,auth_version from users where id=$1`, subject).Scan(&role, &email, &authVersion); err != nil {
		return nil, errors.New("user no longer exists")
	}

	version, ok := claims["ver"].(json.Number)

	if !ok {
		return nil, errors.New("missing session version")
	}

	currentVersion, err := version.Int64()

	if err != nil || currentVersion != authVersion {
		return nil, errors.New("session revoked")
	}

	claims["role"], claims["email"] = role, email

	if a.workspace != nil {
		var exists bool

		if err := a.postgres.Pool.GetContext(r.Context(), &exists, `select exists(select 1 from workspace_members where workspace_id=$1 and user_id=$2 and role=$3 and coalesce(professional_role,'')=$4)`, a.workspace.ID, subject, a.workspace.Role, a.workspace.ProfessionalRole); err != nil || !exists {
			return nil, errors.New("workspace membership revoked")
		}

		claims["role"] = workspacePolicyRole
		claims["workspace_id"] = a.workspace.ID
		claims["member_id"] = a.workspace.MemberID
		role = workspacePolicyRole
	}

	if !a.policy.KnownRole(role) {
		return nil, errors.New("role policy unavailable")
	}

	return claims, nil
}

func decodeMap(r *http.Request) (map[string]any, error) {
	raw, err := io.ReadAll(io.LimitReader(r.Body, (1<<20)+1))

	if err != nil {
		return nil, errors.New("не удалось прочитать JSON")
	}

	if len(raw) > 1<<20 {
		return nil, errors.New("JSON превышает 1 МБ")
	}

	var data map[string]any

	if err := json.Unmarshal(raw, &data); err != nil || data == nil {
		return nil, errors.New("ожидается один JSON-объект")
	}

	return data, nil
}

func decodeJSON(w http.ResponseWriter, r *http.Request, target any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(target); err != nil {
		return err
	}

	var extra any

	if err := decoder.Decode(&extra); err != io.EOF {
		return errors.New("ожидается только один JSON-объект")
	}

	return nil
}

func writeStoreError(w http.ResponseWriter, err error) {

	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, statusNotFound, "Запись не найдена")
		return
	}

	if errors.Is(err, store.ErrInvalidRecord) {
		writeError(w, statusValidationError, "Некорректные поля, связи или область доступа записи")
		return
	}

	var pgErr *pq.Error

	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "P0001":
			writeError(w, http.StatusTooManyRequests, "Лимит ресурсов исчерпан")
			return
		case "42501":
			writeError(w, http.StatusForbidden, "Операция запрещена")
			return
		case "40001", "40P01":
			writeError(w, statusConflict, "Запись изменена параллельно; повторите запрос")
			return
		case "23505":
			writeError(w, statusConflict, "Запись с такими значениями уже существует")
			return
		case "23502", "23503", "23514", "22P02", "22007", "22008", "22003":
			writeError(w, statusValidationError, "Проверьте значения полей и связанные записи")
			return
		}
	}

	writeInternalError(w, err)
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)

	if err := json.NewEncoder(w).Encode(value); err != nil {
		slog.Debug("response encoding failed", "error", err)
	}
}

func writeInternalError(w http.ResponseWriter, err error) {
	slog.Error("request failed", "request_id", w.Header().Get("X-Request-ID"), "error", err)
	writeError(w, statusInternalServerError, "internal error")
}

func writeError(w http.ResponseWriter, status int, message string) {

	if status == statusInternalServerError {
		message = "Внутренняя ошибка сервера"
	}

	requestID := w.Header().Get("X-Request-ID")

	if requestID == "" {
		requestID = uuid.NewString()
		w.Header().Set("X-Request-ID", requestID)
	}

	writeJSON(w, status, dto.ErrorResponse{Error: dto.ErrorDetail{Code: errorCode(status), Message: message, RequestID: requestID}})
}

func errorCode(status int) string {

	switch status {
	case statusBadRequest:
		return errorCodeBadRequest

	case statusUnauthorized:
		return errorCodeUnauthorized

	case statusForbidden:
		return errorCodeForbidden

	case statusNotFound:
		return errorCodeNotFound
	case http.StatusMethodNotAllowed:
		return "METHOD_NOT_ALLOWED"
	case http.StatusUnsupportedMediaType:
		return "UNSUPPORTED_MEDIA_TYPE"

	case statusConflict:
		return errorCodeConflict

	case statusValidationError:
		return errorCodeValidationError

	case statusRateLimited:
		return errorCodeRateLimited

	case statusBadGateway:
		return errorCodeBadGateway

	case statusServiceUnavailable:
		return errorCodeServiceUnavailable

	default:
		return errorCodeInternal
	}
}

func stripClientOwnedFields(entity string, data map[string]any) {

	for _, key := range []string{"id", "created_date", "created_at", "updated_date", "updated_at", "archived_at", "readiness", "gate_checks"} {
		delete(data, key)
	}

	if entity != "team-members" {
		delete(data, "role")
	}

	if entity == "releases" {
		delete(data, "status")
		delete(data, "deployed_at")
	}
}