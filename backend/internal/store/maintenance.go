package store

import "context"

func (p *Postgres) Retain(ctx context.Context) error {
	queries := []string{
		`delete from terminal_tickets where token_hash in(select token_hash from terminal_tickets where expires_at<now() limit 1000)`,
		`delete from webhook_receipts where ctid in(select ctid from webhook_receipts where received_at<now()-interval '1 day' limit 1000)`,
		`delete from job_outbox where id in(select id from job_outbox where published_at<now()-(select value from deployment_limits where name='outbox_retention_days')*interval '1 day' limit 1000)`,
		`delete from background_jobs where id in(select j.id from background_jobs j where status in ('succeeded','failed') and finished_at<now()-(select value from deployment_limits where name='jobs_retention_days')*interval '1 day' and not exists(select 1 from job_outbox o where o.job_id=j.id) limit 1000)`,
		`delete from job_dead_letters where ctid in(select ctid from job_dead_letters where archived_at<now()-(select value from deployment_limits where name='dlq_retention_days')*interval '1 day' limit 1000)`,
	}
	for _, query := range queries {
		if _, err := p.Pool.ExecContext(ctx, query); err != nil {
			return err
		}
	}
	return nil
}