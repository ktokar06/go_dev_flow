package api

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"

	"godevflow/backend/internal/integrations"
)

var integrationKeys = map[string]bool{"jenkins": true, "kafka": true, "n8n": true}

func (a *API) connectorConfig(ctx context.Context, key string) (integrations.Config, error) {
	secrets, err := a.postgres.IntegrationSecrets(ctx, key)

	if err != nil {
		return integrations.Config{}, err
	}
	if err := validateIntegrationURL(secrets.BaseURL); err != nil {
		return integrations.Config{}, err
	}

	return integrations.Config{Key: key, BaseURL: secrets.BaseURL, Enabled: secrets.Enabled, Username: secrets.Username, Token: secrets.Token}, nil
}

func validateIntegrationURL(raw string) error {
	return integrations.ValidateURL(raw)
}

func (a *API) integrationAction(w http.ResponseWriter, r *http.Request) {

	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}

	if !a.policy.Allows(a.roleOf(r), "integrations.access") {
		writeError(w, http.StatusForbidden, "forbidden")
		return
	}
	parts := strings.Split(strings.Trim(strings.TrimPrefix(r.URL.Path, "/integrations/"), "/"), "/")

	if len(parts) != 2 || !integrationKeys[parts[0]] {
		writeError(w, http.StatusNotFound, "unknown integration action")
		return
	}
	key, action := parts[0], parts[1]
	var input struct {
		Job     string            `json:"job"`
		Params  map[string]string `json:"params"`
		Topic   string            `json:"topic"`
		Key     string            `json:"key"`
		Value   any               `json:"value"`
		Webhook string            `json:"webhook"`
		Payload map[string]any    `json:"payload"`
	}

	if r.ContentLength != 0 {
		if err := decodeJSON(w, r, &input); err != nil && !errors.Is(err, io.EOF) {
			writeError(w, http.StatusBadRequest, "invalid JSON")
			return
		}
	}
	cfg, err := a.connectorConfig(r.Context(), key)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	var result integrations.Result

	switch key + ":" + action {
	case "jenkins:test", "kafka:test", "n8n:test":
		result, err = integrations.Ping(r.Context(), cfg)
		status, message := "connected", ""

		if err != nil || !result.OK {
			status, message = "error", firstNonEmpty(errText(err), result.Message)
		}
		if err := a.postgres.SetIntegrationStatus(r.Context(), key, status, message); err != nil {
			slog.Error("integration status update failed", "error", err, "integration", key)
		}
	case "jenkins:build":
		result, err = integrations.JenkinsBuild(r.Context(), cfg, input.Job, input.Params)
	case "jenkins:last-build":
		result, err = integrations.JenkinsLastBuild(r.Context(), cfg, input.Job)
	case "kafka:publish":
		result, err = integrations.KafkaPublish(r.Context(), cfg, input.Topic, input.Key, input.Value)
	case "n8n:trigger":
		result, err = integrations.N8NTrigger(r.Context(), cfg, input.Webhook, input.Payload)
	default:
		writeError(w, http.StatusNotFound, "unknown integration action")
		return
	}

	if errors.Is(err, integrations.ErrDisabled) {
		writeJSON(w, http.StatusConflict, map[string]any{"ok": false, "message": "Интеграция выключена или не задан адрес. Включите её в настройках."})
		return
	}

	if action != "test" {
		status := "success"

		if err != nil || !result.OK {
			status = "failed"
		}
		claims, claimsErr := a.claims(r)

		if claimsErr != nil {
			writeError(w, statusUnauthorized, "unauthorized")
			return
		}
		payload, marshalErr := json.Marshal(map[string]any{"action": action, "http_status": result.Status, "triggered_by": claims["sub"]})
		if marshalErr != nil {
			writeError(w, statusInternalServerError, "integration event encoding failed")
			return
		}

		if recordErr := a.postgres.RecordIntegrationEvent(r.Context(), key, action, status, fmt.Sprintf("%s %s: %s", key, action, status), input.Topic, "", payload); recordErr != nil {
			slog.Error("integration event write failed", "error", recordErr, "integration", key)
		}
	}
	code := http.StatusOK

	if err != nil {
		code = http.StatusBadGateway
		result.Message = firstNonEmpty(result.Message, errText(err))
	}
	writeJSON(w, code, result)
}

func (a *API) integrationWebhook(w http.ResponseWriter, r *http.Request) {

	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	key := strings.Trim(strings.TrimPrefix(r.URL.Path, "/webhooks/"), "/")

	if !integrationKeys[key] {
		writeError(w, http.StatusNotFound, "unknown integration")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	body, err := io.ReadAll(r.Body)

	if err != nil {
		writeError(w, http.StatusBadRequest, "cannot read body")
		return
	}
	workspaceID := r.Header.Get("X-Workspace-ID")
	if _, err := uuid.Parse(workspaceID); err != nil {
		writeError(w, 400, "X-Workspace-ID is required")
		return
	}
	var secret string
	if err := a.postgres.Pool.GetContext(r.Context(), &secret, `select coalesce(webhook_secret,'') from integration_configs where workspace_id=$1 and integration_key=$2 and enabled`, workspaceID, key); err != nil {
		writeError(w, 401, "invalid webhook credentials")
		return
	}

	if strings.TrimSpace(secret) == "" {
		writeError(w, http.StatusServiceUnavailable, "webhook secret is not configured")
		return
	}
	secret, err = a.postgres.SecretCipher.Decrypt(secret, workspaceID+"/"+key+"/webhook_secret")
	if err != nil {
		writeError(w, 503, "webhook credentials unavailable")
		return
	}

	stamp, eventID := r.Header.Get("X-GoDevFlow-Timestamp"), r.Header.Get("X-GoDevFlow-Event-ID")
	seconds, parseErr := strconv.ParseInt(stamp, 10, 64)
	now := time.Now().Unix()
	if parseErr != nil || seconds < now-300 || seconds > now+300 || len(eventID) == 0 || len(eventID) > 128 || strings.ContainsAny(eventID, "\r\n") {
		writeError(w, 401, "invalid webhook timestamp or event ID")
		return
	}
	signedBody := append([]byte(workspaceID+"."+key+"."+stamp+"."+eventID+"."), body...)
	if !validSignature(secret, signedBody, r.Header.Get("X-GoDevFlow-Signature")) {
		writeError(w, http.StatusUnauthorized, "invalid signature")
		return
	}
	var event struct {
		Type    string `json:"type"`
		Status  string `json:"status"`
		Message string `json:"message"`
		Topic   string `json:"topic"`
		Project string `json:"project"`
	}

	if err := json.Unmarshal(body, &event); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	if event.Message == "" {
		writeError(w, http.StatusUnprocessableEntity, "message is required")
		return
	}

	metadata, _ := json.Marshal(map[string]string{"event_id": eventID})
	accepted, err := a.postgres.AcceptWebhook(r.Context(), workspaceID, key, eventID, firstNonEmpty(event.Type, "event"), firstNonEmpty(event.Status, "info"), event.Message, event.Topic, event.Project, metadata)
	if err != nil {
		writeInternalError(w, err)
		return
	}
	if !accepted {
		writeError(w, 409, "event already accepted")
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]any{"accepted": true})
}

func validSignature(secret string, body []byte, header string) bool {

	if secret == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	expected := "sha256=" + hex.EncodeToString(mac.Sum(nil))

	return hmac.Equal([]byte(expected), []byte(header))
}

func firstNonEmpty(values ...string) string {

	for _, value := range values {
		if strings.TrimSpace(value) != "" {
			return value
		}
	}

	return ""
}

func errText(err error) string {

	if err == nil {
		return ""
	}

	return err.Error()
}