package store

import (
	"context"
	"log/slog"
	"time"
)

func (p *Postgres) ReserveResource(ctx context.Context, kind string, bytes int64) (string, error) {
	var id string
	err := p.Pool.GetContext(ctx, &id, `select reserve_resource($1,$2)::text`, kind, bytes)
	return id, err
}

func (p *Postgres) ReleaseResource(id string) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()

	if _, err := p.Pool.ExecContext(ctx, `select release_resource($1)`, id); err != nil {
		slog.Error("resource lease release failed", "error", err)
	}
}

func (p *Postgres) RenewTerminal(ctx context.Context, id string) bool {
	var valid bool
	return p.Pool.GetContext(ctx, &valid, `select renew_terminal($1)`, id) == nil && valid
}

func (p *Postgres) CommitUpload(ctx context.Context, id string, file map[string]any) error {
	_, err := p.Pool.ExecContext(ctx, `select commit_upload($1,$2,$3,$4,$5)`, id, file["file_uri"], file["name"], file["mime"], file["size"])
	return err
}