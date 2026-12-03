package store

import (
	"context"
	"strings"

	"godevflow/backend/internal/closer"
)

func (p *Postgres) EncryptIntegrations(ctx context.Context) error {
	tx, err := p.Pool.BeginTxx(ctx, nil)

	if err != nil {
		return err
	}

	defer closer.Rollback("encrypt integrations", tx.Rollback)
	rows, err := tx.QueryxContext(ctx, `select workspace_id::text,integration_key,username,token,webhook_secret from integration_configs for update`)

	if err != nil {
		return err
	}

	var records [][5]string

	for rows.Next() {
		var item [5]string

		if err := rows.Scan(&item[0], &item[1], &item[2], &item[3], &item[4]); err != nil {
			closer.Close("integration rows", rows)
			return err
		}

		records = append(records, item)
	}

	err = rows.Err()
	closer.Close("integration rows", rows)

	if err != nil {
		return err
	}

	for _, item := range records {
		for i, field := range []string{"username", "token", "webhook_secret"} {
			value := item[i+2]
			aad := item[0] + "/" + item[1] + "/" + field

			if strings.HasPrefix(value, "enc:") {
				value, err = p.SecretCipher.Decrypt(value, aad)

				if err != nil {
					return err
				}
			}

			item[i+2], err = p.SecretCipher.Encrypt(value, aad)

			if err != nil {
				return err
			}
		}

		if _, err := tx.ExecContext(ctx, `update integration_configs set username=$3,token=$4,webhook_secret=$5 where workspace_id=$1 and integration_key=$2`, item[0], item[1], item[2], item[3], item[4]); err != nil {
			return err
		}
	}

	return tx.Commit()
}