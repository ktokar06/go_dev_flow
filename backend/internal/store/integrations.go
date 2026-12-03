package store

import (
	"context"
	"godevflow/backend/internal/closer"
	"time"

	"github.com/jmoiron/sqlx"
)

type IntegrationConfig struct {
	IntegrationKey string     `json:"integration_key"`
	BaseURL        string     `json:"base_url"`
	Enabled        bool       `json:"enabled"`
	Status         string     `json:"status"`
	LastCheckedAt  *time.Time `json:"last_checked_at,omitempty"`
	LastError      string     `json:"last_error,omitempty"`
	UpdatedDate    time.Time  `json:"updated_date"`
}

func (p *Postgres) IntegrationConfigs(ctx context.Context) ([]IntegrationConfig, error) {
	rows, err := p.Pool.QueryxContext(ctx, `select integration_key,base_url,enabled,status,last_checked_at,coalesce(last_error,''),updated_date from integration_configs order by integration_key`)

	if err != nil {
		return nil, err
	}

	defer closer.Close("sql rows", rows)
	result := []IntegrationConfig{}

	for rows.Next() {
		var item IntegrationConfig

		if err := rows.Scan(&item.IntegrationKey, &item.BaseURL, &item.Enabled, &item.Status, &item.LastCheckedAt, &item.LastError, &item.UpdatedDate); err != nil {
			return nil, err
		}

		result = append(result, item)
	}

	return result, rows.Err()
}

type IntegrationSecrets struct {
	Version       string
	BaseURL       string
	Enabled       bool
	Username      string
	Token         string
	WebhookSecret string
}

func (p *Postgres) IntegrationSecrets(ctx context.Context, key string) (IntegrationSecrets, error) {
	var item IntegrationSecrets
	var workspace string
	err := p.Pool.QueryRowxContext(ctx, `select workspace_id,base_url,enabled,username,token,webhook_secret,updated_date::text from integration_configs where integration_key=$1`, key).
		Scan(&workspace, &item.BaseURL, &item.Enabled, &item.Username, &item.Token, &item.WebhookSecret, &item.Version)

	if err != nil {
		return item, err
	}

	item.Username, err = p.SecretCipher.Decrypt(item.Username, workspace+"/"+key+"/username")

	if err != nil {
		return IntegrationSecrets{}, err
	}

	item.Token, err = p.SecretCipher.Decrypt(item.Token, workspace+"/"+key+"/token")

	if err != nil {
		return IntegrationSecrets{}, err
	}

	item.WebhookSecret, err = p.SecretCipher.Decrypt(item.WebhookSecret, workspace+"/"+key+"/webhook_secret")

	return item, err
}

func (p *Postgres) ConfigureIntegration(ctx context.Context, tx *sqlx.Tx, key, url string, enabled bool, username, token, secret string) (string, error) {
	username, token, secret, err := p.encryptCredentials(ctx, tx, key, username, token, secret)

	if err != nil {
		return "", err
	}

	var version string
	err = tx.GetContext(ctx, &version, `insert into integration_configs(integration_key,base_url,enabled,username,token,webhook_secret,status) values($1,$2,$3,$4,$5,$6,'pending') on conflict(workspace_id,integration_key) do update set base_url=excluded.base_url,enabled=excluded.enabled,username=case when excluded.username='' then integration_configs.username else excluded.username end,token=case when excluded.token='' then integration_configs.token else excluded.token end,webhook_secret=case when excluded.webhook_secret='' then integration_configs.webhook_secret else excluded.webhook_secret end,status='pending',last_error='',updated_date=clock_timestamp() returning updated_date::text`, key, url, enabled, username, token, secret)

	return version, err
}

func (p *Postgres) encryptCredentials(ctx context.Context, tx *sqlx.Tx, key, username, token, secret string) (string, string, string, error) {
	var workspace string

	if err := tx.GetContext(ctx, &workspace, `select current_workspace()::text`); err != nil {
		return "", "", "", err
	}

	user, err := p.SecretCipher.Encrypt(username, workspace+"/"+key+"/username")

	if err != nil {
		return "", "", "", err
	}

	credential, err := p.SecretCipher.Encrypt(token, workspace+"/"+key+"/token")

	if err != nil {
		return "", "", "", err
	}

	webhook, err := p.SecretCipher.Encrypt(secret, workspace+"/"+key+"/webhook_secret")
	return user, credential, webhook, err
}

func (p *Postgres) SetIntegrationStatus(ctx context.Context, key, status, lastError string) error {
	_, err := p.Pool.ExecContext(ctx, `update integration_configs set status=$2, last_error=$3, last_checked_at=now() where integration_key=$1`, key, status, lastError)

	return err
}

func (p *Postgres) RecordIntegrationEvent(ctx context.Context, source, kind, status, message, topic, project string, payload []byte) error {

	if len(payload) == 0 {
		payload = []byte("{}")
	}

	_, err := p.Pool.ExecContext(ctx, `insert into integration_events (source,type,status,message,topic,project_name,payload,occurred_at) values ($1,$2,$3,$4,$5,$6,$7::jsonb,now())`,
		source, kind, status, message, topic, project, string(payload))

	return err
}