package api

import (
	"net/http"
	"slices"

	"godevflow/backend/internal/store"
)

var databaseEntities = []string{
	"projects", "tasks", "sprints", "project-members", "documents", "code-files",
	"file-attachments", "test-cases", "test-runs", "defects", "releases",
	"task-comments", "task-history", "task-worklog", "release-history", "release-worklog", "db-migrations",
}

func (a *API) databaseSchema(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "use GET")
		return
	}

	if !a.canUseDatabase() {
		writeError(w, http.StatusForbidden, "Просмотр схемы доступен DBA, DevOps и руководителю")
		return
	}

	entity := r.URL.Query().Get("entity")

	if r.URL.Query().Get("scope") == "all" {
		tables, err := a.postgres.DatabaseCatalog(r.Context())

		if err != nil {
			writeStoreError(w, err)
			return
		}

		writeJSON(w, http.StatusOK, map[string]any{"tables": tables})
		return
	}

	if entity == "" {
		writeJSON(w, http.StatusOK, map[string]any{"entities": databaseEntities})
		return
	}

	if !slices.Contains(databaseEntities, entity) {
		writeError(w, http.StatusNotFound, "table not found")
		return
	}

	schema, err := a.postgres.DatabaseSchema(r.Context(), entity)

	if err != nil {
		writeStoreError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, schema)
}

func (a *API) databaseQuery(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "use POST")
		return
	}

	if !a.canUseDatabase() {
		writeError(w, http.StatusForbidden, "Запросы доступны DBA, DevOps и руководителю")
		return
	}

	var input struct {
		SQL string `json:"sql"`
	}

	if decodeJSON(w, r, &input) != nil {
		writeError(w, 422, "Передайте текст запроса")
		return
	}

	query, err := store.ParseDatabaseSelect(input.SQL)

	if err != nil {
		writeError(w, 422, err.Error())
		return
	}

	if !slices.Contains(databaseEntities, query.Entity) {
		writeError(w, 403, "Таблица недоступна для запросов")
		return
	}

	claims, err := a.claims(r)

	if err != nil {
		writeError(w, 401, "unauthorized")
		return
	}

	result, err := a.postgres.DatabaseQuery(r.Context(), query, a.entityScope(query.Entity, claims, claimString(claims, "role")))

	if err != nil {
		writeError(w, 422, "Запрос не выполнен: проверьте колонки, тип значения и оператор. Максимальное время - 2 секунды")
		return
	}

	writeJSON(w, 200, result)
}

func (a *API) canUseDatabase() bool {
	if a.workspace == nil {
		return false
	}

	if a.workspace.Role == store.WorkspaceOwner || a.workspace.Role == store.WorkspaceAdmin {
		return true
	}

	for _, role := range a.workspace.Specializations() {
		if slices.Contains([]string{"dba", "team_lead", "devops"}, role) {
			return true
		}
	}

	return false
}
