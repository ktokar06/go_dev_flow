package middleware

import (
	"encoding/json"
	"log/slog"
	"net"
	"net/http"
	"strconv"
	"sync"
	"time"
)

type bucket struct {
	started time.Time
	count   int
}

const maxRateLimitClients = 10000

func RateLimit(limit int, window time.Duration, next http.Handler) http.Handler {
	var mu sync.Mutex
	clients := make(map[string]bucket)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := clientIP(r)
		now := time.Now()
		mu.Lock()
		item, known := clients[key]

		if !known && len(clients) >= maxRateLimitClients {
			for client, value := range clients {
				if now.Sub(value.started) >= window {
					delete(clients, client)
				}
			}

			if len(clients) >= maxRateLimitClients {
				mu.Unlock()
				w.Header().Set("Retry-After", strconv.Itoa(int(window.Seconds())+1))
				http.Error(w, "rate limiter capacity reached", http.StatusServiceUnavailable)
				return
			}
		}

		if item.started.IsZero() || now.Sub(item.started) >= window {
			item = bucket{started: now}
		}

		item.count++
		clients[key] = item

		allowed := item.count <= limit
		mu.Unlock()

		if !allowed {
			retry := int(time.Until(item.started.Add(window)).Seconds()) + 1
			w.Header().Set("Retry-After", strconv.Itoa(retry))
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			encodeErr := json.NewEncoder(w).Encode(map[string]any{"error": map[string]string{"code": "RATE_LIMITED", "message": "too many requests", "request_id": w.Header().Get("X-Request-ID")}})

			if encodeErr != nil {
				slog.Debug("rate limit response failed", "error", encodeErr)
			}

			return
		}

		next.ServeHTTP(w, r)
	})
}

func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)

	if err == nil && host != "" {
		return host
	}

	return "unknown"
}

func SecurityHeaders(next http.Handler) http.Handler {

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
		next.ServeHTTP(w, r)
	})
}