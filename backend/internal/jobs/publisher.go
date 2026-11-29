package jobs

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"time"

	"godevflow/backend/internal/closer"
)

func PublishOne(ctx context.Context, store Store, broker *Broker) (bool, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	tx, err := store.DB.BeginTxx(ctx, nil)

	if err != nil {
		return false, err
	}
	defer closer.Rollback("publish outbox", tx.Rollback)
	var id int64
	var message Message
	var destination string
	err = tx.QueryRowxContext(ctx, `select id,job_id,generation,destination from job_outbox where published_at is null and available_at<=now() order by available_at,id limit 1 for update skip locked`).Scan(&id, &message.ID, &message.Generation, &destination)

	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}

	if err != nil {
		return false, err
	}

	if err := broker.Publish(ctx, destination, message); err != nil {
		return false, err
	}

	if _, err := tx.ExecContext(ctx, `update job_outbox set published_at=now() where id=$1`, id); err != nil {
		return false, err
	}

	return true, tx.Commit()
}

func RunPublisher(ctx context.Context, store Store, address string) {
	for ctx.Err() == nil {
		recoverCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
		recoverErr := store.Recover(recoverCtx)
		cancel()
		if recoverErr != nil {
			slog.Error("job recovery failed", "error", recoverErr)
		}
		broker, err := OpenBroker(ctx, address)

		if err != nil {
			slog.Warn("publisher broker unavailable")
			pause(ctx, 3*time.Second)
			continue
		}
		lastRecovery := time.Time{}

		for ctx.Err() == nil {
			if time.Since(lastRecovery) > 10*time.Second {
				archiveCtx, archiveCancel := context.WithTimeout(ctx, 10*time.Second)
				err = ArchiveDeadLetters(archiveCtx, store, broker)
				archiveCancel()
				if err != nil {
					slog.Error("DLQ archive failed", "error", err)
					break
				}
				recoverCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
				err = store.Recover(recoverCtx)
				cancel()
				lastRecovery = time.Now()

				if err != nil {
					slog.Error("job recovery failed", "error", err)
					break
				}
			}
			var sent bool
			sent, err = PublishOne(ctx, store, broker)

			if err != nil {
				slog.Warn("outbox publication failed", "error", err)
				break
			}

			if !sent {
				pause(ctx, 250*time.Millisecond)
			}
		}
		broker.Close()
		pause(ctx, time.Second)
	}
}

func pause(ctx context.Context, duration time.Duration) {
	timer := time.NewTimer(duration)
	defer timer.Stop()

	select {
	case <-ctx.Done():
	case <-timer.C:
	}
}