package store

import (
	"context"

	"godevflow/backend/internal/authz"
	"godevflow/backend/internal/closer"
)

func (p *Postgres) AuthorizationPolicy(ctx context.Context) (*authz.Policy, error) {
	roles, err := p.roles(ctx)

	if err != nil {
		return nil, err
	}

	permissions, err := p.permissions(ctx)

	if err != nil {
		return nil, err
	}

	return authz.New(roles, permissions), nil
}

func (p *Postgres) roles(ctx context.Context) ([]authz.Role, error) {
	rows, err := p.Pool.QueryxContext(ctx, `select name, coalesce(stream,'') from roles order by name`)

	if err != nil {
		return nil, err
	}

	defer closer.Close("sql rows", rows)
	result := []authz.Role{}

	for rows.Next() {
		var role authz.Role

		if err := rows.Scan(&role.Name, &role.Stream); err != nil {
			return nil, err
		}

		result = append(result, role)
	}

	return result, rows.Err()
}

func (p *Postgres) permissions(ctx context.Context) ([]authz.Permission, error) {
	rows, err := p.Pool.QueryxContext(ctx, `select role, permission from role_permissions order by role, permission`)

	if err != nil {
		return nil, err
	}

	defer closer.Close("sql rows", rows)
	result := []authz.Permission{}

	for rows.Next() {
		var permission authz.Permission

		if err := rows.Scan(&permission.Role, &permission.Permission); err != nil {
			return nil, err
		}

		result = append(result, permission)
	}

	return result, rows.Err()
}