package api

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"godevflow/backend/internal/integrations"
	"godevflow/backend/internal/store"
)

func releaseText(item map[string]any, key string) string {
	value, _ := item[key].(string)

	return value
}

func (a *API) releaseGate(r *http.Request, release map[string]any, user string) (map[string]any, error) {
	ci := false
	job, version := releaseText(release, "ci_job"), releaseText(release, "version")

	if job != "" && version != "" {
		cfg, err := a.connectorConfig(r.Context(), "jenkins")

		if err != nil {
			return nil, err
		}

		ci, err = integrations.JenkinsCI(r.Context(), cfg, job, version)

		if err != nil {
			return nil, err
		}
	}

	return a.postgres.ReleaseGate(r.Context(), releaseText(release, "id"), user, version, releaseText(release, "environment"), job, ci)
}

func (a *API) releaseAction(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, statusUnauthorized, "unauthorized")
		return
	}

	parts := strings.Split(strings.Trim(strings.TrimPrefix(r.URL.Path, "/releases/"), "/"), "/")

	if len(parts) != 2 {
		writeError(w, statusBadRequest, "release id and action are required")
		return
	}

	releaseID, action := parts[0], parts[1]

	if action == "deploy" || action == "rollback" || action == "quality-gate" || action == "deployment-status" {
		writeError(w, http.StatusServiceUnavailable, releaseDeliveryUnavailable)
		return
	}

	release, err := a.postgres.Get(r.Context(), "releases", releaseID)

	if err != nil {
		writeStoreError(w, err)
		return
	}

	role, user := claimString(claims, "role"), claimString(claims, "sub")

	if action == "deployments" && r.Method == http.MethodGet {
		items, err := a.postgres.List(r.Context(), "release-deployments", map[string]string{"release_id": releaseID}, 100)

		if err != nil {
			writeInternalError(w, err)
			return
		}

		writeJSON(w, http.StatusOK, map[string]any{"items": items})
		return
	}

	if r.Method != http.MethodPost {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	permission := "releases.deploy"

	if action == "quality-gate" {
		permission = "releases.quality-gate"
	}

	if !a.policy.Allows(role, permission) {
		writeError(w, statusForbidden, "forbidden")
		return
	}

	switch action {
	case "approve":
		if strings.TrimSpace(releaseText(release, "version")) == "" || strings.TrimSpace(releaseText(release, "environment")) == "" {
			writeError(w, statusValidationError, "Перед согласованием укажите версию и окружение релиза")
			return
		}
		var input struct {
			Status string `json:"status"`
			Note   string `json:"note"`
		}

		if decodeJSON(w, r, &input) != nil || (input.Status != "approved" && input.Status != "rejected") || len(input.Note) > 2000 {
			writeError(w, statusValidationError, "status must be approved or rejected; note up to 2000 bytes")
			return
		}

		item, err := a.postgres.Save(r.Context(), "release-approvals", "", map[string]any{"release_id": releaseID, "user_id": user, "version": releaseText(release, "version"), "environment": releaseText(release, "environment"), "status": input.Status, "note": input.Note}, true)

		if err != nil {
			writeStoreError(w, err)
			return
		}

		writeJSON(w, http.StatusCreated, item)
	case "quality-gate":
		result, err := a.releaseGate(r, release, user)

		if err != nil {
			writeError(w, http.StatusBadGateway, "quality gate evidence unavailable")
			return
		}

		writeJSON(w, http.StatusOK, result)
	case "deploy", "rollback":
		a.startReleaseDeployment(w, r, release, user, action)
	case "deployment-status":
		a.refreshReleaseDeployment(w, r, releaseID)
	default:
		writeError(w, statusNotFound, "unknown release action")
	}
}

func (a *API) startReleaseDeployment(w http.ResponseWriter, r *http.Request, release map[string]any, user, action string) {
	key := r.Header.Get("Idempotency-Key")

	if len(key) == 0 || len(key) > 128 {
		writeError(w, statusValidationError, "Idempotency-Key is required, up to 128 bytes")
		return
	}

	version := releaseText(release, "version")

	if action == "rollback" {
		var input struct {
			Version string `json:"version"`
		}

		if decodeJSON(w, r, &input) != nil || strings.TrimSpace(input.Version) == "" {
			writeError(w, statusValidationError, "previously deployed version is required")
			return
		}

		version = input.Version
	}

	job := releaseText(release, action+"_job")

	previous, err := a.postgres.List(r.Context(), "release-deployments", map[string]string{"release_id": releaseText(release, "id"), "idempotency_key": key}, 1)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	if len(previous) != 0 {
		if previous[0]["action"] != action || previous[0]["target_version"] != version {
			writeError(w, statusConflict, "Idempotency-Key already used for another deployment")
			return
		}

		writeJSON(w, http.StatusOK, previous[0])
		return
	}

	if _, err := integrations.JenkinsJobPath(job); err != nil || version == "" {
		writeError(w, statusValidationError, "configure release version and jenkins job")
		return
	}

	if action == "deploy" {
		gate, err := a.releaseGate(r, release, user)

		if err != nil {
			writeError(w, http.StatusBadGateway, "quality gate evidence unavailable")
			return
		}

		if gate["status"] != "passed" {
			writeJSON(w, http.StatusConflict, gate)
			return
		}
	}

	secrets, err := a.postgres.IntegrationSecrets(r.Context(), "jenkins")

	if err != nil || !secrets.Enabled {
		writeError(w, http.StatusServiceUnavailable, "jenkins deployment integration unavailable")
		return
	}

	cfg := integrations.Config{Key: "jenkins", BaseURL: secrets.BaseURL, Enabled: secrets.Enabled, Username: secrets.Username, Token: secrets.Token}
	item, created, err := a.postgres.BeginDeployment(r.Context(), releaseText(release, "id"), user, key, action, version, releaseText(release, "environment"), job, secrets.Version)

	if errors.Is(err, store.ErrReleaseChanged) {
		writeError(w, statusConflict, "release changed, deployment active, key conflict or rollback target unavailable")
		return
	}

	if err != nil {
		writeStoreError(w, err)
		return
	}

	if !created {
		writeJSON(w, http.StatusOK, item)
		return
	}

	id := releaseText(item, "id")
	result, providerErr := integrations.JenkinsBuild(r.Context(), cfg, job, map[string]string{"RELEASE_VERSION": version, "RELEASE_ID": releaseText(release, "id"), "DEPLOYMENT_ID": id, "ACTION": action, "ENVIRONMENT": releaseText(release, "environment")})
	status, reference, message := "pending", "", "provider result unknown; reconcile using DEPLOYMENT_ID before retrying"

	if providerErr == nil && result.OK {
		queue, err := integrations.JenkinsQueueID(releaseText(result.Data, "location"))

		if err == nil {
			status, reference, message = "running", "queue:"+queue, ""
		}
	} else if providerErr == nil && result.Status >= 400 && result.Status < 500 {
		status, message = "failed", "jenkins rejected deployment request"
	}

	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 5*time.Second)
	defer cancel()

	if err := a.postgres.UpdateDeployment(ctx, id, status, reference, message); err != nil {
		writeInternalError(w, err)
		return
	}

	item, err = a.postgres.Get(ctx, "release-deployments", id)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	writeJSON(w, http.StatusAccepted, item)
}

func (a *API) refreshReleaseDeployment(w http.ResponseWriter, r *http.Request, releaseID string) {
	var input struct {
		DeploymentID string `json:"deployment_id"`
		BuildNumber  int64  `json:"build_number"`
	}

	if decodeJSON(w, r, &input) != nil {
		writeError(w, statusBadRequest, "invalid JSON")
		return
	}

	if _, err := uuid.Parse(input.DeploymentID); err != nil {
		writeError(w, statusValidationError, "deployment_id must be UUID")
		return
	}

	item, err := a.postgres.Get(r.Context(), "release-deployments", input.DeploymentID)

	if err != nil || releaseText(item, "release_id") != releaseID {
		writeError(w, statusNotFound, "deployment not found")
		return
	}

	if item["status"] != "pending" && item["status"] != "running" {
		writeJSON(w, http.StatusOK, item)
		return
	}

	cfg, err := a.postgres.IntegrationSecrets(r.Context(), "jenkins")

	if err != nil || cfg.Version != releaseText(item, "config_version") {
		writeError(w, statusConflict, "deployment integration changed; reconciliation required")
		return
	}

	providerReference := releaseText(item, "external_job_id")

	if input.BuildNumber < 0 {
		writeError(w, statusValidationError, "build_number must be positive")
		return
	}

	if input.BuildNumber > 0 {
		providerReference = "build:" + strconv.FormatInt(input.BuildNumber, 10)
	}

	status, reference, err := integrations.JenkinsDeploymentStatus(r.Context(), integrations.Config{Key: "jenkins", BaseURL: cfg.BaseURL, Enabled: cfg.Enabled, Username: cfg.Username, Token: cfg.Token}, releaseText(item, "job_name"), providerReference, input.DeploymentID)

	if err != nil {
		if input.BuildNumber == 0 && reference != releaseText(item, "external_job_id") {
			if saveErr := a.postgres.UpdateDeployment(r.Context(), input.DeploymentID, "running", reference, "build status temporarily unavailable"); saveErr != nil {
				writeInternalError(w, saveErr)
				return
			}
		}

		writeError(w, http.StatusBadGateway, "deployment status unavailable; reconciliation may be required")
		return
	}

	if err := a.postgres.UpdateDeployment(r.Context(), input.DeploymentID, status, reference, ""); err != nil {
		writeInternalError(w, err)
		return
	}

	item, err = a.postgres.Get(r.Context(), "release-deployments", input.DeploymentID)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, item)
}