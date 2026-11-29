package middleware

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"godevflow/backend/internal/limits"
)

func SharedLimit(limiter *limits.Redis, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/healthz" || r.URL.Path == "/readyz" {
			next.ServeHTTP(w, r)
			return
		}
		allowed, err := limiter.Allow(r.Context(), "ip", clientIP(r), 600, time.Minute)

		if err == nil && allowed && strings.HasPrefix(r.URL.Path, "/api/frontend/auth/") && r.URL.Path != "/api/frontend/auth/me" {
			allowed, err = limiter.Allow(r.Context(), "auth-ip", clientIP(r), 30, time.Minute)
		}

		if err != nil {
			w.Header().Set("Retry-After", "5")
			writeLimitError(w, http.StatusServiceUnavailable, "SERVICE_UNAVAILABLE", "rate limiter unavailable")
			return
		}

		if !allowed {
			w.Header().Set("Retry-After", "60")
			writeLimitError(w, http.StatusTooManyRequests, "RATE_LIMITED", "too many requests")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeLimitError(w http.ResponseWriter, status int, code, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(map[string]any{"error": map[string]string{"code": code, "message": message, "request_id": w.Header().Get("X-Request-ID")}}); err != nil {
		slog.Debug("rate limit response failed", "error", err)
	}
}