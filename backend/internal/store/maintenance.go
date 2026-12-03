package store

import "context"

func (p *Postgres) Retain(ctx context.Context) error {
	queries := []string{
		`delete from terminal_tickets where token_hash in(select token_hash from terminal_tickets where expires_at<now() limit 1000)`,
		`delete from webhook_receipts where ctid in(select ctid from webhook_receipts where received_at<now()-interval '1 day' limit 1000)`,
	}

	for _, query := range queries {
		if _, err := p.Pool.ExecContext(ctx, query); err != nil {
			return err
		}
	}

	return nil
}