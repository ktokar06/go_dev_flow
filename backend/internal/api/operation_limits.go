package api

import (
	"net/http"
	"strings"
	"time"
)

func (a *API) allowWorkspaceOperation(w http.ResponseWriter, r *http.Request, user, workspace string) bool {
	category, limit := "requests", 300

	switch {
	case r.Method == http.MethodPost && r.URL.Path == "/api/files":
		category, limit = "uploads", 10
	case (strings.HasPrefix(r.URL.Path, "/api/integrations/") || strings.HasPrefix(r.URL.Path, "/api/config/integrations")) && r.Method != http.MethodGet:
		category, limit = "integrations", 20
	case strings.HasPrefix(r.URL.Path, "/api/virtual-machines"):
		category, limit = "vm", 20
	}

	for _, identity := range []struct {
		scope, id string
		limit     int
	}{{"user", user, limit}, {"workspace", workspace, limit * 4}} {
		allowed, err := a.operationLimits.Allow(r.Context(), category+":"+identity.scope, identity.id, identity.limit, time.Minute)

		if err != nil {
			w.Header().Set("Retry-After", "60")
			writeError(w, http.StatusServiceUnavailable, "rate limiter unavailable")
			return false
		}

		if !allowed {
			w.Header().Set("Retry-After", "60")
			writeError(w, http.StatusTooManyRequests, "too many requests")
			return false
		}
	}

	return true
}