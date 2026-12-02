package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"

	"godevflow/backend/internal/config"
	"godevflow/backend/internal/storage"
	"godevflow/backend/internal/store"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	apply := flag.Bool("apply", false, "apply retention and remove orphan uploads")
	flag.Parse()

	cfg, err := config.Load()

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

	path := os.Getenv("UPLOAD_DIR")

	if path == "" {
		path = "./uploads"
	}

	files, err := storage.NewLocal(path)

	if err != nil {
		return err
	}

	count, err := files.CleanOrphans(ctx, p, *apply)

	if err != nil {
		return err
	}

	fmt.Printf("orphan files: %d; apply=%v\n", count, *apply)

	if *apply {
		return p.Retain(ctx)
	}

	return nil
}