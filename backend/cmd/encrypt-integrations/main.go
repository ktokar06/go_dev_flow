package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"godevflow/backend/internal/config"
	"godevflow/backend/internal/store"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()

	if err != nil {
		return err
	}

	cipher, err := cfg.IntegrationCipher()

	if err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()

	p, err := store.NewPostgres(ctx, cfg.DatabaseURL)

	if err != nil {
		return err
	}

	defer p.Close()

	p.SecretCipher = cipher

	return p.EncryptIntegrations(ctx)
}