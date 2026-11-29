package api

import (
	"context"
	"mime"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

const requestTimeout = 40 * time.Second

func httpContract(c *gin.Context) {
	r := c.Request
	var methods []string
	switch c.FullPath() {
	case "/healthz", "/readyz":
		methods = []string{http.MethodGet, http.MethodHead}
	case "/api/frontend/:entity", "/api/frontend/:entity/*path":
		methods = []string{http.MethodGet, http.MethodPost, http.MethodPatch, http.MethodDelete}
	case "/api/frontend/files":
		methods = []string{http.MethodPost}
	case "/api/frontend/files/*path":
		methods = []string{http.MethodGet, http.MethodHead}
	case "/api/frontend/profiles/*path":
		methods = []string{http.MethodGet, http.MethodPut}
	case "/api/backend/config/integrations", "/api/backend/config/integrations/*path":
		methods = []string{http.MethodGet, http.MethodPut}
	case "/api/backend/jobs/metrics":
		methods = []string{http.MethodGet}
	case "/api/backend/releases/*path":
		methods = []string{http.MethodPost}
		if strings.HasSuffix(r.URL.Path, "/deployments") {
			methods = []string{http.MethodGet}
		}
	case "/api/backend/records/*path", "/api/backend/integrations/*path", "/api/backend/webhooks/*path":
		methods = []string{http.MethodPost}
	}
	if len(methods) > 0 {
		allowed := false
		for _, method := range methods {
			allowed = allowed || r.Method == method
		}
		if !allowed {
			c.Header("Allow", strings.Join(methods, ", "))
			writeError(c.Writer, http.StatusMethodNotAllowed, "method not allowed")
			c.Abort()
			return
		}
	}
	terminal := c.FullPath() == "/api/backend/virtual-machines/*path" && strings.HasSuffix(r.URL.Path, "/terminal") && r.Method == http.MethodGet && websocket.IsWebSocketUpgrade(r)
	if !terminal {
		ctx, cancel := context.WithTimeout(r.Context(), requestTimeout)
		defer cancel()
		c.Request = r.WithContext(ctx)
	}
	if r.Method == http.MethodPost || r.Method == http.MethodPut || r.Method == http.MethodPatch {
		if r.ContentLength != 0 && r.URL.Path != "/api/frontend/files" && !strings.HasPrefix(r.URL.Path, "/api/backend/webhooks/") {
			mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
			if err != nil || mediaType != "application/json" {
				writeError(c.Writer, http.StatusUnsupportedMediaType, "Content-Type must be application/json")
				c.Abort()
				return
			}
		}
	}
	c.Next()
}