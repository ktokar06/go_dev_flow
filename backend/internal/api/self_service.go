package api

import (
	"net/http"
	"strings"
)

func (a *API) selfService(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	userID := claimString(claims, "sub")
	parts := strings.Split(strings.Trim(strings.TrimPrefix(r.URL.Path, "/me/"), "/"), "/")

	if parts[0] == "direction" && len(parts) == 2 && r.Method == http.MethodGet {
		a.teamDirection(w, r, userID, parts[1])
		return
	}

	writeError(w, http.StatusNotFound, "not found")
}

func writeValidationError(w http.ResponseWriter, fields map[string]string) {
	requestID := w.Header().Get("X-Request-ID")
	writeJSON(w, http.StatusUnprocessableEntity, map[string]any{"error": map[string]any{"code": "VALIDATION_ERROR", "message": "Некорректные данные", "fields": fields, "request_id": requestID}})
}