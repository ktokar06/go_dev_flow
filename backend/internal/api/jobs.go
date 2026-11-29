package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"godevflow/backend/internal/jobs"
)

func (a *API) backgroundJobs(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	r = r.WithContext(ctx)
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, statusUnauthorized, "unauthorized")
		return
	}
	owner, role := claimString(claims, "sub"), claimString(claims, "role")
	repository := jobs.Store{DB: a.postgres.Pool}
	id := strings.Trim(strings.TrimPrefix(r.URL.Path, "/jobs"), "/")

	if r.Method == http.MethodGet && id != "" {
		if _, err := uuid.Parse(id); err != nil {
			writeError(w, statusNotFound, "job not found")
			return
		}
		job, err := repository.Get(ctx, id, owner, a.policy.Allows(role, "jobs.view-all"))

		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, statusNotFound, "job not found")
			return
		}

		if err != nil {
			writeInternalError(w, err)
			return
		}

		if (job.Kind == "integration.check" || job.Kind == "integration.sync") && !a.policy.Allows(role, "integrations.access") {
			writeError(w, statusForbidden, "forbidden")
			return
		}

		if job.Kind == "report.tasks" && job.Status == "succeeded" && !a.policy.Allows(role, "jobs.view-all") {
			var result map[string]any

			stream, _ := a.policy.Stream(role)
			professional := role
			if a.workspace != nil {
				professional = a.workspace.ProfessionalRole
			}
			var projectScope string
			if err := a.postgres.Pool.GetContext(ctx, &projectScope, `select md5(coalesce(string_agg(id::text,',' order by id),'')) from projects`); err != nil {
				writeInternalError(w, err)
				return
			}
			if json.Unmarshal(job.Result, &result) != nil || result["scope_role"] != professional || result["stream"] != stream || result["project_scope"] != projectScope {
				writeError(w, statusForbidden, "report permissions changed; request a new report")
				return
			}
		}
		writeJSON(w, http.StatusOK, job)
		return
	}

	if r.Method != http.MethodPost || id != "" {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}
	var input jobs.Request

	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, statusBadRequest, "invalid JSON")
		return
	}

	if input.Kind == "integration.check" && !a.policy.Allows(role, "integrations.access") {
		writeError(w, statusForbidden, "forbidden")
		return
	}

	if input.Kind == "integration.sync" && !a.policy.Allows(role, "integrations.configure") {
		writeError(w, statusForbidden, "forbidden")
		return
	}

	if a.sharedLimits != nil {
		allowed, err := a.sharedLimits.Allow(ctx, "jobs", owner, 30, time.Minute)

		if err != nil {
			writeError(w, statusServiceUnavailable, "rate limiter unavailable")
			return
		}

		if !allowed {
			w.Header().Set("Retry-After", "60")
			writeError(w, statusRateLimited, "too many jobs")
			return
		}
	}
	job, _, err := repository.Enqueue(ctx, owner, r.Header.Get("Idempotency-Key"), input)

	if err != nil {
		switch {
		case errors.Is(err, jobs.ErrInvalid):
			writeError(w, statusValidationError, "invalid job or missing Idempotency-Key")
		case errors.Is(err, jobs.ErrConflict):
			writeError(w, statusConflict, "Idempotency-Key already used")
		case errors.Is(err, jobs.ErrCapacity):
			w.Header().Set("Retry-After", "30")
			writeError(w, statusServiceUnavailable, "job queue capacity exceeded")
		default:
			writeInternalError(w, err)
		}
		return
	}
	w.Header().Set("Location", "/api/frontend/jobs/"+job.ID)
	writeJSON(w, http.StatusAccepted, job)
}

func (a *API) jobMetrics(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}
	_, err := a.claims(r)

	if err != nil || !a.policy.Allows(a.roleOf(r), "jobs.metrics") {
		writeError(w, statusForbidden, "forbidden")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	var queued, running, retry, failed, succeeded, pending int64
	var oldest float64
	err = a.postgres.Pool.QueryRowxContext(ctx, `select count(*) filter(where status='queued'),count(*) filter(where status='running'),count(*) filter(where status='retry'),count(*) filter(where status='failed'),count(*) filter(where status='succeeded'),coalesce(extract(epoch from now()-min(created_at) filter(where status in ('queued','retry'))),0) from background_jobs`).Scan(&queued, &running, &retry, &failed, &succeeded, &oldest)

	if err == nil {
		err = a.postgres.Pool.GetContext(ctx, &pending, `select count(*) from job_outbox where published_at is null`)
	}

	if err != nil {
		writeInternalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"queued":                 queued,
		"running":                running,
		"retry":                  retry,
		"failed":                 failed,
		"succeeded":              succeeded,
		"outbox_pending":         pending,
		"oldest_waiting_seconds": oldest,
	})
}