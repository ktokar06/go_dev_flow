package main

import (
	"context"
	"errors"
	"log/slog"
	"os"
	"os/signal"
	"strconv"
	"syscall"

	"godevflow/backend/internal/closer"
	"godevflow/backend/internal/config"
	"godevflow/backend/internal/jobs"
	"godevflow/backend/internal/logging"
	"godevflow/backend/internal/store"
)

func main() {
	if err := run(); err != nil {
		slog.Error("job process stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	cfg, err := config.Load()

	if err != nil {
		return err
	}

	logger, logFile, err := logging.New(cfg.LogLevel, cfg.LogFile)

	if err != nil {
		return err
	}

	defer func() {
		slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stderr, nil)))
		closer.Close("jobs log", logFile)
	}()

	slog.SetDefault(logger)

	cipher, err := cfg.IntegrationCipher()

	if err != nil {
		return err
	}

	postgres, err := store.NewPostgres(ctx, cfg.DatabaseURL)

	if err != nil {
		return err
	}

	defer postgres.Close()

	if err := postgres.CheckServiceRole(ctx, "gdf_jobs"); err != nil {
		return err
	}

	postgres.SecretCipher = cipher

	if err := postgres.OpenRuntime(ctx, cfg.RuntimeDatabaseURL); err != nil {
		return err
	}

	policy, err := postgres.AuthorizationPolicy(ctx)

	if err != nil {
		return err
	}

	address := os.Getenv("RABBITMQ_URL")

	if address == "" {
		return errors.New("RABBITMQ_URL is required")
	}

	if len(os.Args) == 2 && os.Args[1] == "publisher" {
		jobs.RunPublisher(ctx, jobs.Store{DB: postgres.Pool}, address)
		return nil
	}

	queue := os.Getenv("WORKER_QUEUE")

	if queue != "light" && queue != "heavy" {
		return errors.New("WORKER_QUEUE must be light or heavy")
	}

	concurrency, err := strconv.Atoi(os.Getenv("WORKER_CONCURRENCY"))

	if err != nil || concurrency < 1 || concurrency > 16 {
		return errors.New("WORKER_CONCURRENCY must be between 1 and 16")
	}

	slog.Info("worker started", "queue", queue, "concurrency", concurrency)
	jobs.RunWorker(ctx, postgres, policy, address, queue, concurrency)

	return nil
}