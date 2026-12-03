package api

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"strings"
)

const sessionCookie = "gdf_session"

func (a *API) csrfToken(session string) string {
	mac := hmac.New(sha256.New, []byte(a.jwtSecret))
	mac.Write([]byte("csrf:" + session))
	return hex.EncodeToString(mac.Sum(nil))
}

func (a *API) setSessionCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{Name: sessionCookie, Value: token, Path: "/", HttpOnly: true, Secure: strings.HasPrefix(a.corsOrigin, "https://"), SameSite: http.SameSiteStrictMode, MaxAge: 3600})
	w.Header().Set("Cache-Control", "no-store")
}

func (a *API) clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{Name: sessionCookie, Value: "", Path: "/", HttpOnly: true, Secure: strings.HasPrefix(a.corsOrigin, "https://"), SameSite: http.SameSiteStrictMode, MaxAge: -1})
	w.Header().Set("Cache-Control", "no-store")
}

func (a *API) csrfProtected(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions || strings.HasPrefix(r.URL.Path, "/api/webhooks/") {
			next.ServeHTTP(w, r)
			return
		}

		cookie, err := r.Cookie(sessionCookie)

		if r.URL.Path == "/api/auth/login" || r.URL.Path == "/api/auth/register" {
			if (err == nil || r.Header.Get("Origin") != "") && !a.sameOriginRequest(r) {
				writeError(w, http.StatusForbidden, "origin not allowed")
				return
			}

			next.ServeHTTP(w, r)
			return
		}

		if err == nil && cookie.Value != "" {
			if !a.sameOriginRequest(r) || !hmac.Equal([]byte(r.Header.Get("X-CSRF-Token")), []byte(a.csrfToken(cookie.Value))) {
				writeError(w, http.StatusForbidden, "CSRF verification failed")
				return
			}
		} else if r.Header.Get("Origin") != "" && !a.sameOriginRequest(r) {
			writeError(w, http.StatusForbidden, "origin not allowed")
			return
		}

		next.ServeHTTP(w, r)
	})
}