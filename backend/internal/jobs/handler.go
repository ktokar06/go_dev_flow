package jobs

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"

	"godevflow/backend/internal/authz"
	"godevflow/backend/internal/integrations"
	"godevflow/backend/internal/store"
)

func Execute(ctx context.Context, postgres *store.Postgres, policy *authz.Policy, job Job) (any, string, bool) {
	membership, err := postgres.Membership(ctx, job.UserID, job.WorkspaceID)
	if err != nil {
		return nil, "MEMBERSHIP_UNAVAILABLE", !errors.Is(err, sql.ErrNoRows)
	}
	role := membership.ProfessionalRole
	manager := membership.Role == store.WorkspaceOwner || membership.Role == store.WorkspaceAdmin
	if stream, _ := policy.Stream(role); !manager && stream == "" {
		role = "user"
	}
	scoped, closeScope, err := postgres.Workspace(ctx, job.WorkspaceID, job.UserID)
	if err != nil {
		return nil, "DATABASE_UNAVAILABLE", true
	}
	defer closeScope()
	postgres = scoped
	var input Request

	if json.Unmarshal(job.Payload, &input) != nil {
		return nil, "INVALID_PAYLOAD", false
	}

	switch job.Kind {
	case "integration.sync":
		if !manager && !policy.Allows(role, "integrations.configure") {
			return nil, "FORBIDDEN", false
		}

		return syncIntegration(ctx, postgres, job, input)
	case "integration.check":
		if !manager && !policy.Allows(role, "integrations.access") {
			return nil, "FORBIDDEN", false
		}
		cfg, err := postgres.IntegrationSecrets(ctx, input.Integration)

		if err != nil {
			return nil, "INTEGRATION_UNAVAILABLE", !errors.Is(err, sql.ErrNoRows)
		}

		if !cfg.Enabled {
			return nil, "INTEGRATION_DISABLED", false
		}
		result, err := integrations.Ping(ctx, integrations.Config{Key: input.Integration, BaseURL: cfg.BaseURL, Enabled: cfg.Enabled, Username: cfg.Username, Token: cfg.Token})

		if err != nil {
			return nil, "PROVIDER_UNAVAILABLE", true
		}

		if !result.OK {
			return nil, "PROVIDER_REJECTED", result.Status == 429 || result.Status >= 500
		}

		return map[string]any{"integration": input.Integration, "http_status": result.Status, "ok": true}, "", false
	case "report.tasks":
		stream, restricted := policy.Stream(role)
		if manager {
			stream = ""
			restricted = false
		}

		if !manager && !restricted && !policy.Allows(role, "reports.tasks.all") {
			return nil, "FORBIDDEN", false
		}
		var total, archived, blocked int64
		var projectScope string
		err := postgres.Pool.QueryRowxContext(ctx, `select count(*),count(*) filter(where archived_at is not null),count(*) filter(where blocked),(select md5(coalesce(string_agg(id::text,',' order by id),'')) from projects) from tasks where ($1='' or stream=$1)`, stream).Scan(&total, &archived, &blocked, &projectScope)

		if err != nil {
			return nil, "REPORT_UNAVAILABLE", true
		}

		return map[string]any{"scope_role": role, "stream": stream, "project_scope": projectScope, "total": total, "archived": archived, "blocked": blocked}, "", false
	default:
		return nil, "UNSUPPORTED_JOB", false
	}
}