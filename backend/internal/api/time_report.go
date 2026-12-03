package api

import (
	"net/http"
	"strings"
)

func (a *API) projectTimeReport(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "use GET")
		return
	}

	id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/projects/"), "/time-report")

	if _, err = a.postgres.Get(r.Context(), "projects", id); err != nil {
		writeStoreError(w, err)
		return
	}

	report, err := a.postgres.ProjectTimeReport(r.Context(), id, a.entityScope("tasks", claims, claimString(claims, "role")))

	if err != nil {
		writeStoreError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, report)
}