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
	"slices"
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

	parts := strings.Split(strings.Trim(strings.TrimPrefix(r.URL.Path, "/integrations/"), "/"), "/")

	if len(parts) != 2 || !integrationKeys[parts[0]] {
		writeError(w, http.StatusNotFound, "unknown integration action")
		return
	}

	key, action := parts[0], parts[1]
	permission := "execute"

	if key == "jenkins" && (action == "pipeline-config" || action == "create-pipeline") {
		permission = "configure"
	}

	if key == "kafka" && action == "brokers" {
		permission = "configure"
	}

	if action == "test" {
		permission = "test"
	}

	if action == "last-build" || action == "inspect" || (key == "jenkins" && (action == "build-details" || action == "build-console")) {
		permission = "read"
	}

	if !a.integrationAllowed(r.Context(), key, permission) {
		writeError(w, http.StatusForbidden, "Недостаточно прав для действия интеграции")
		return
	}

	var input struct {
		ProjectID string            `json:"project_id"`
		Job       string            `json:"job"`
		Number    int64             `json:"number"`
		Script    string            `json:"script"`
		Params    map[string]string `json:"params"`
		Topic     string            `json:"topic"`
		Key       string            `json:"key"`
		Value     any               `json:"value"`
		Webhook   string            `json:"webhook"`
		Payload   map[string]any    `json:"payload"`
	}

	if r.ContentLength != 0 {
		if err := decodeJSON(w, r, &input); err != nil && !errors.Is(err, io.EOF) {
			writeError(w, http.StatusBadRequest, "invalid JSON")
			return
		}
	}

	projectName := ""
	if input.ProjectID != "" {
		project, err := a.postgres.Get(r.Context(), "projects", input.ProjectID)
		if err != nil {
			writeStoreError(w, err)
			return
		}
		projectName, _ = project["name"].(string)
	}

	if action != "test" && !(key == "kafka" && action == "brokers") {
		policy, err := a.integrationAccess(r.Context(), key)
		resource := input.Job

		if key == "kafka" {
			resource = input.Topic
		}

		if key == "n8n" {
			resource = input.Webhook
		}

		allowedResources := policy.Resources

		if key == "n8n" && action == "inspect" {
			allowedResources = policy.Workflows
		}

		if err != nil || !slices.Contains(allowedResources, resource) {
			writeError(w, http.StatusForbidden, "Ресурс не разрешён в этом рабочем пространстве")
			return
		}

		for name, value := range input.Params {
			if name != "BRANCH" || len(value) > 200 || strings.ContainsAny(value, "\r\n") {
				writeError(w, 422, "Недопустимый параметр job")
				return
			}
		}
	}

	if key == "jenkins" && (action == "build-details" || action == "build-console") && input.Number <= 0 {
		writeError(w, 422, "Укажите положительный номер сборки")
		return
	}

	if action == "create-pipeline" && (strings.TrimSpace(input.Script) == "" || len(input.Script) > 256<<10) {
		writeError(w, 422, "Укажите Jenkinsfile размером до 256 КБ")
		return
	}

	cfg, err := a.connectorConfig(r.Context(), key)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	var result integrations.Result

	switch key + ":" + action {
	case "jenkins:build-details", "jenkins:build-console":
		result, err = integrations.JenkinsBuildDetails(r.Context(), cfg, input.Job, input.Number, action == "build-console")
	case "jenkins:pipeline-config":
		result, err = integrations.JenkinsPipelineConfig(r.Context(), cfg, input.Job)
	case "jenkins:create-pipeline":
		result, err = integrations.JenkinsCreatePipeline(r.Context(), cfg, input.Job, input.Script)
	case "kafka:brokers":
		result, err = integrations.KafkaBrokers(r.Context(), cfg)
	case "jenkins:inspect", "kafka:inspect", "n8n:inspect":
		resource := input.Job
		if key == "kafka" {
			resource = input.Topic
		}
		if key == "n8n" {
			resource = input.Webhook
		}
		result, err = integrations.InspectResource(r.Context(), cfg, resource)
	case "jenkins:test", "kafka:test", "n8n:test":
		result, err = integrations.Ping(r.Context(), cfg)
		status, message := "connected", ""

		if err != nil || !result.OK {
			status, message = "error", "Не удалось подтвердить соединение с провайдером"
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

	if action != "test" && action != "inspect" && action != "last-build" && action != "brokers" && action != "pipeline-config" && action != "build-details" && action != "build-console" {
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

		if recordErr := a.postgres.RecordIntegrationEvent(r.Context(), key, action, status, fmt.Sprintf("%s %s: %s", key, action, status), input.Topic, projectName, payload); recordErr != nil {
			slog.Error("integration event write failed", "error", recordErr, "integration", key)
		}
	}

	code := http.StatusOK

	if err != nil {
		code = http.StatusBadGateway
		result.Message = "Не удалось подтвердить соединение с провайдером"
	}

	data := result.Data
	result.Data = nil

	if err == nil && result.OK {
		switch action {
		case "create-pipeline":
			result.Message = "Задание " + input.Job + " создано в Jenkins. Сборка не запускалась."
		case "build":
			result.Message = "Jenkins принял задание " + input.Job + " в очередь. Обновите данные задания, чтобы увидеть сборку."
			if location, ok := data["location"].(string); ok {
				if id, parseErr := integrations.JenkinsQueueID(location); parseErr == nil {
					result.Message = "Jenkins: задание " + input.Job + " принято в очередь №" + id + ". Обновите данные задания для просмотра результата."
				}
			}
		case "publish":
			result.Message = "Kafka: сообщение отправлено в топик " + input.Topic
			if offsets, ok := data["offsets"].([]any); ok && len(offsets) > 0 {
				if entry, ok := offsets[0].(map[string]any); ok {
					if entry["error_code"] != nil {
						result.OK = false
						result.Message = "Kafka не записала сообщение. Проверьте доступность раздела и права публикации."
					} else {
						result.Message += fmt.Sprintf("; раздел %v, offset %v", entry["partition"], entry["offset"])
					}
				}
			}
		case "trigger":
			result.Message = "n8n: webhook " + input.Webhook + " принял запрос. HTTP-ответ не подтверждает завершение всех узлов; результат доступен в журнале выполнения n8n."
		case "test":
			result.Message = "Соединение с " + key + " подтверждено. Права конкретных ресурсов проверяются при обращении к ним."
		}
	}

	if (action == "last-build" || action == "build-details") && err == nil && result.OK {
		result.Data = map[string]any{}

		for _, field := range []string{"number", "displayName", "building", "result", "duration", "estimatedDuration", "timestamp"} {
			result.Data[field] = data[field]
		}
	}

	if action == "build-console" && err == nil && result.OK {
		text, _ := data["body"].(string)
		result.Data = map[string]any{"text": text}
	}

	if action == "inspect" && err == nil && result.OK {
		result.Data = integrationResourceData(key, data)
	}

	if action == "pipeline-config" && err == nil && result.OK {
		result.Data = data
	}

	if action == "brokers" && err == nil && result.OK {
		ids := []int{}
		brokers, _ := data["brokers"].([]any)

		for _, item := range brokers {
			if id, ok := item.(float64); ok && id >= 0 && id <= 2147483647 && len(ids) < 1000 {
				ids = append(ids, int(id))
			}
		}

		result.Data = map[string]any{"brokers": ids}
	}

	if !result.OK && err == nil && result.Status >= 300 {
		reason := map[int]string{
			400: "Провайдер отклонил параметры. Проверьте имя ресурса и формат данных.",
			401: "Провайдер не принял авторизацию. Проверьте имя пользователя и API token.",
			403: "Провайдер запретил операцию. Проверьте права токена; для Jenkins также проверьте CSRF и настройки reverse proxy.",
			404: "Ресурс не найден. Проверьте имя задания, топика или ID процесса и базовый адрес.",
			409: "Задание с таким именем уже существует. Выберите другое разрешённое имя.",
			429: "Превышен лимит запросов провайдера. Повторите операцию позже.",
		}[result.Status]

		if reason == "" {
			reason = "Провайдер не выполнил запрос. Проверьте его состояние и журнал сервиса."
		}

		result.Message = fmt.Sprintf("%s · %s · HTTP %d: %s", key, action, result.Status, reason)
	}

	writeJSON(w, code, result)
}

func integrationResourceData(key string, data map[string]any) map[string]any {
	result := map[string]any{}
	fields := map[string][]string{
		"jenkins": {"name", "color", "buildable", "inQueue"},
		"kafka":   {"name"},
		"n8n":     {"id", "name", "active", "updatedAt"},
	}

	for _, field := range fields[key] {
		result[field] = data[field]
	}

	listKey := map[string]string{"jenkins": "builds", "kafka": "partitions", "n8n": "nodes"}[key]
	listFields := map[string][]string{
		"jenkins": {"number", "result", "building", "duration", "timestamp"},
		"kafka":   {"partition", "leader"},
		"n8n":     {"id", "name", "type"},
	}
	items := []map[string]any{}
	raw, _ := data[listKey].([]any)

	for _, value := range raw {
		if len(items) >= 100 {
			break
		}

		row, ok := value.(map[string]any)

		if !ok {
			continue
		}

		item := map[string]any{}

		for _, field := range listFields[key] {
			item[field] = row[field]
		}

		items = append(items, item)
	}

	result[listKey] = items
	return result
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