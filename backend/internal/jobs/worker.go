package jobs

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log/slog"
	"sync"
	"time"

	"github.com/google/uuid"
	amqp "github.com/rabbitmq/amqp091-go"
	"godevflow/backend/internal/authz"
	"godevflow/backend/internal/store"
)

func RunWorker(ctx context.Context, postgres *store.Postgres, policy *authz.Policy, address, queue string, concurrency int) {
	for ctx.Err() == nil {
		broker, err := OpenBroker(ctx, address)

		if err != nil {
			slog.Warn("worker broker unavailable")
			pause(ctx, 3*time.Second)
			continue
		}
		err = consume(ctx, postgres, policy, broker, queue, concurrency)
		broker.Close()

		if err != nil && ctx.Err() == nil {
			slog.Warn("worker disconnected", "error", err)
		}
		pause(ctx, time.Second)
	}
}

func consume(ctx context.Context, postgres *store.Postgres, policy *authz.Policy, broker *Broker, queue string, concurrency int) error {
	if err := broker.transport.SetDeadline(time.Now().Add(10 * time.Second)); err != nil {
		return err
	}
	if err := broker.Channel.Qos(concurrency, 0, false); err != nil {
		return err
	}
	tag := uuid.NewString()
	deliveries, err := broker.Channel.Consume(QueuePrefix+queue, tag, false, false, false, false, nil)

	if err != nil {
		return err
	}
	if err := broker.transport.SetDeadline(time.Time{}); err != nil {
		return err
	}
	workCtx, cancel := context.WithCancel(context.Background())
	defer cancel()
	var workers sync.WaitGroup
	stop := make(chan struct{})
	stopDone := make(chan struct{})
	acks := &acknowledger{broker: broker}
	go func() {
		defer close(stopDone)
		select {
		case <-ctx.Done():
			if err := acks.write(func() error { return broker.Channel.Cancel(tag, true) }); err != nil {
				slog.Debug("consumer cancel failed", "error", err)
			}
		case <-stop:
		}
	}()
	defer func() { close(stop); <-stopDone }()

	for i := 0; i < concurrency; i++ {
		workers.Add(1)
		go func() {
			defer workers.Done()

			for delivery := range deliveries {
				delivery.Acknowledger = acks
				if ctx.Err() != nil {
					if err := delivery.Nack(false, true); err != nil {
						slog.Debug("delivery release failed", "error", err)
					}
					return
				}
				process(workCtx, postgres, policy, queue, delivery)
			}
		}()
	}
	finished := make(chan struct{})
	go func() { workers.Wait(); close(finished) }()

	select {
	case <-finished:
		return nil
	case <-ctx.Done():
		timer := time.NewTimer(35 * time.Second)
		defer timer.Stop()

		select {
		case <-finished:
		case <-timer.C:
			cancel()
			broker.Close()
			<-finished
		}
		return nil
	}
}

func process(ctx context.Context, postgres *store.Postgres, policy *authz.Policy, queue string, delivery amqp.Delivery) {
	var message Message
	valid := len(delivery.Body) <= 1024 && json.Unmarshal(delivery.Body, &message) == nil

	if _, err := uuid.Parse(message.ID); !valid || err != nil || message.Generation < 0 {
		if err := delivery.Reject(false); err != nil {
			slog.Warn("invalid delivery rejection failed", "error", err)
		}
		return
	}
	store := Store{DB: postgres.Pool}
	claimCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	job, err := store.Claim(claimCtx, message.ID, queue, message.Generation)
	cancel()

	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		slog.Error("job claim failed", "job_id", message.ID, "error", err)
		pause(ctx, time.Second)

		if err := delivery.Nack(false, true); err != nil {
			slog.Warn("job requeue failed", "error", err)
		}
		return
	}

	if err == nil {
		timeout := LightTimeout

		if queue == "heavy" {
			timeout = HeavyTimeout
		}
		jobCtx, stop := context.WithTimeout(ctx, timeout)
		started := time.Now()
		result, code, retry := Execute(jobCtx, postgres, policy, job)
		stop()
		finishCtx, finishCancel := context.WithTimeout(context.Background(), 5*time.Second)
		err = store.Complete(finishCtx, job, result, code, retry)
		finishCancel()

		if err != nil {
			slog.Error("job completion not persisted", "job_id", job.ID, "error", err)

			if err := delivery.Nack(false, true); err != nil {
				slog.Warn("job requeue failed", "error", err)
			}
			return
		}
		slog.Info("job processed", "job_id", job.ID, "kind", job.Kind, "attempt", job.Attempts, "error_code", code, "duration_ms", time.Since(started).Milliseconds())
	}

	if err := delivery.Ack(false); err != nil {
		slog.Warn("job acknowledgement failed", "error", err)
	}
}