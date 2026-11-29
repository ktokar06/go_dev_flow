package jobs

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"godevflow/backend/internal/integrations"
	"godevflow/backend/internal/store"
)

func syncIntegration(ctx context.Context, postgres *store.Postgres, job Job, input Request) (any, string, bool) {
	cfg, err := postgres.IntegrationSecrets(ctx, input.Integration)

	if err != nil {
		return nil, "INTEGRATION_UNAVAILABLE", !errors.Is(err, sql.ErrNoRows)
	}

	if !cfg.Enabled {
		return nil, "INTEGRATION_DISABLED", false
	}

	var cursor integrations.HistoryCursor

	if len(job.Progress) > 0 && json.Unmarshal(job.Progress, &cursor) != nil {
		return nil, "INVALID_PROGRESS", false
	}

	if (input.ConfigVersion != "" && input.ConfigVersion != cfg.Version) || (cursor.Version != "" && cursor.Version != cfg.Version) {
		return nil, "INTEGRATION_CHANGED", false
	}

	cursor.Version = cfg.Version
	connector := integrations.Config{Key: input.Integration, BaseURL: cfg.BaseURL, Enabled: cfg.Enabled, Username: cfg.Username, Token: cfg.Token}

	for page := 0; page < 20 && !cursor.Complete; page++ {
		if deadline, ok := ctx.Deadline(); ok && time.Until(deadline) < 15*time.Second {
			return map[string]any{"imported": cursor.Imported, "complete": false}, "CONTINUE", true
		}

		runs, next, err := integrations.HistoryStep(ctx, connector, cursor)

		if err == nil {
			err = postgres.ImportIntegrationHistory(ctx, input.Integration, cfg.BaseURL, cfg.Version, job.ID, job.LeaseToken, runs, next)
		}

		if errors.Is(err, store.ErrIntegrationChanged) {
			return nil, "INTEGRATION_CHANGED", false
		}

		if err != nil {
			return map[string]any{"imported": cursor.Imported, "complete": false}, "HISTORY_SYNC_FAILED", true
		}

		cursor = next
	}

	result := map[string]any{"integration": input.Integration, "imported": cursor.Imported, "complete": cursor.Complete}

	if !cursor.Complete {
		return result, "CONTINUE", true
	}

	return result, "", false
}