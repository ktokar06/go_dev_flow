package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"

	"godevflow/backend/internal/closer"
	"godevflow/backend/internal/store"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	email := flag.String("email", "", "existing initial owner email")
	flag.Parse()

	if *email == "" || os.Getenv("DATABASE_URL") == "" {
		return fmt.Errorf("--email and DATABASE_URL are required")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	p, err := store.NewPostgres(ctx, os.Getenv("DATABASE_URL"))

	if err != nil {
		return err
	}

	defer p.Close()

	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}

	defer closer.Rollback("initial owner", tx.Rollback)

	var id string

	if err := tx.GetContext(ctx, &id, `select id from workspaces where id=$1 for update`, store.LegacyWorkspaceID); err != nil {
		return err
	}

	var count int

	if err := tx.GetContext(ctx, &count, `select count(*) from workspace_members where workspace_id=$1 and role='owner'`, id); err != nil {
		return err
	}

	if count > 0 {
		return fmt.Errorf("initial owner already assigned")
	}

	result, err := tx.ExecContext(ctx, `update workspace_members set role='owner' where workspace_id=$1 and user_id=(select id from users where lower(email)=lower($2))`, id, *email)

	if err != nil {
		return err
	}

	n, err := result.RowsAffected()

	if err != nil {
		return err
	}

	if n != 1 {
		return fmt.Errorf("email must identify an existing migrated member")
	}

	return tx.Commit()
}