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
		if r.URL.Path == "/api/frontend" || strings.HasPrefix(r.URL.Path, "/api/frontend/") {
			frontend.ServeHTTP(w, r)
			return
		}

		api.ServeHTTP(w, r)
	})
}