package main

import (
	"context"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"godevflow/backend/internal/api"
	"godevflow/backend/internal/closer"
	"godevflow/backend/internal/config"
	"godevflow/backend/internal/limits"
	"godevflow/backend/internal/logging"
	"godevflow/backend/internal/middleware"
	"godevflow/backend/internal/storage"
	"godevflow/backend/internal/store"
)

func main() {
	if err := run(); err != nil {
		slog.Error("api stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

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

		if err := logFile.Close(); err != nil {
			slog.Error("log close failed", "error", err)
		}
	}()

	slog.SetDefault(logger)

	frontendLogger, frontendLogFile, err := logging.New(cfg.FrontendLogLevel, cfg.FrontendLogFile)

	if err != nil {
		return err
	}

	defer closer.Close("frontend log", frontendLogFile)

	if err := cfg.Validate(); err != nil {
		logger.Error("invalid server configuration", "error", err)
		return err
	}

	cipher, err := cfg.IntegrationCipher()

	if err != nil {
		return err
	}

	postgres, err := store.NewPostgres(ctx, cfg.DatabaseURL)

	if err != nil {
		slog.Error("postgres connection failed", "error", err)
		return err
	}

	defer postgres.Close()

	if err := postgres.CheckServiceRole(ctx, "gdf_control"); err != nil {
		return err
	}

	postgres.SecretCipher = cipher

	if err := postgres.OpenRuntime(ctx, cfg.RuntimeDatabaseURL); err != nil {
		return err
	}

	files, err := storage.NewLocal(value("UPLOAD_DIR", "./uploads"))

	if err != nil {
		return err
	}

	policy, err := postgres.AuthorizationPolicy(ctx)

	if err != nil {
		logger.Error("authorization policy load failed", "error", err)
		return err
	}

	var shared *limits.Redis

	if address := os.Getenv("REDIS_URL"); address != "" {
		shared, err = limits.Open(ctx, address)

		if err != nil {
			return err
		}

		defer closer.Close("redis", shared.Client)
	}

	h := api.New(postgres, cfg.JWTSecret, files, cfg.CORSOrigin, policy, shared)

	if shared != nil {
		h = middleware.SharedLimit(shared, h)
	} else {
		h = middleware.SharedLimit(limits.NewLocal(10000), h)
	}

	h = middleware.SecurityHeaders(h)

	server := &http.Server{
		Addr:              net.JoinHostPort(cfg.Host, cfg.Port),
		Handler:           logging.Routes(logger, frontendLogger, cors(h, cfg.CORSOrigin)),
		BaseContext:       func(net.Listener) context.Context { return ctx },
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      45 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}

	stopped := make(chan struct{})
	defer func() { stop(); <-stopped }()

	go func() {
		defer close(stopped)

		<-ctx.Done()

		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		if err := server.Shutdown(shutdownCtx); err != nil {
			logger.Error("graceful shutdown failed", "error", err)

			if err := server.Close(); err != nil {
				logger.Error("server close failed", "error", err)
			}
		}
	}()

	logger.Info("api listening", "address", server.Addr)

	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		logger.Error("api stopped", "error", err)
		return err
	}

	logger.Info("api shutdown")

	return nil
}

func value(key, fallback string) string {
	if result := os.Getenv(key); result != "" {
		return result
	}

	return fallback
}

func cors(next http.Handler, origin string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Add("Vary", "Origin")
		w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key, X-Workspace-ID, X-CSRF-Token")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}