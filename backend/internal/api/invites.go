package api

import (
	"errors"
	"net/http"

	"godevflow/backend/internal/store"
)

func (a *API) acceptInvite(w http.ResponseWriter, r *http.Request, token string) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, statusUnauthorized, "unauthorized")
		return
	}

	userID := claimString(claims, "sub")
	email := claimString(claims, "email")
	workspace, err := a.postgres.AcceptWorkspaceInvite(r.Context(), userID, email, token)

	switch {
	case errors.Is(err, store.ErrWorkspaceAccess):
		writeError(w, statusNotFound, "Приглашение недействительно или уже использовано")
	case err != nil:
		writeStoreError(w, err)
	default:
		writeJSON(w, 200, map[string]any{"workspace": workspace, "status": "accepted"})
	}
}