package store

import (
	"context"
	"fmt"
)

func (p *Postgres) SaveVMCredentials(ctx context.Context, id, authType, secret, fingerprint string) error {
	vm, err := p.Get(ctx, "virtual-machines", id)

	if err != nil {
		return err
	}

	aad := fmt.Sprint(vm["workspace_id"]) + "/" + id + "/ssh"
	encrypted, err := p.SecretCipher.Encrypt(secret, aad)

	if err != nil {
		return err
	}

	_, err = p.Pool.ExecContext(ctx, `insert into vm_ssh_credentials(vm_id,auth_type,secret,host_fingerprint) values($1,$2,$3,$4) on conflict(vm_id) do update set auth_type=excluded.auth_type,secret=excluded.secret,host_fingerprint=excluded.host_fingerprint,updated_at=now()`, id, authType, encrypted, fingerprint)
	return err
}

func (p *Postgres) VMCredentials(ctx context.Context, id string) (string, string, string, error) {
	var workspace, authType, encrypted, fingerprint string
	err := p.Pool.QueryRowxContext(ctx, `select workspace_id::text,auth_type,secret,host_fingerprint from vm_ssh_credentials where vm_id=$1`, id).Scan(&workspace, &authType, &encrypted, &fingerprint)

	if err != nil {
		return "", "", "", err
	}

	secret, err := p.SecretCipher.Decrypt(encrypted, workspace+"/"+id+"/ssh")
	return authType, secret, fingerprint, err
}