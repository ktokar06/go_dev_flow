package logging

import (
	"log/slog"
	"net/http"
	"strings"
)

func Routes(apiLogger, frontendLogger *slog.Logger, next http.Handler) http.Handler {
	api := Middleware(apiLogger.With("source", "backend"), next)
	frontend := Middleware(frontendLogger.With("source", "frontend-api"), next)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path
		operation := path == "/api/jobs/metrics" || path == "/api/config/integrations" || strings.HasPrefix(path, "/api/config/integrations/") || strings.HasPrefix(path, "/api/records/") || strings.HasPrefix(path, "/api/integrations/") || strings.HasPrefix(path, "/api/webhooks/")
		parts := strings.Split(strings.Trim(path, "/"), "/")
		if len(parts) == 4 && parts[0] == "api" && (parts[1] == "releases" || parts[1] == "virtual-machines") {
			operation = true
		}
		if !operation && (path == "/api" || strings.HasPrefix(path, "/api/")) {
			frontend.ServeHTTP(w, r)
			return
		}

		api.ServeHTTP(w, r)
	})
}