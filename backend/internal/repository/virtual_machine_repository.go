package repository

import (
	"context"
	"godevflow/backend/internal/store"
)

type VirtualMachineRepository struct{ database *store.Postgres }

func NewVirtualMachineRepository(database *store.Postgres) *VirtualMachineRepository {

	return &VirtualMachineRepository{database: database}
}

func (r *VirtualMachineRepository) Get(ctx context.Context, id string) (map[string]any, error) {

	return r.database.Get(ctx, "virtual-machines", id)
}

func (r *VirtualMachineRepository) SSHCredentials(ctx context.Context, id string) (string, string, string, error) {
	return r.database.VMCredentials(ctx, id)
}

func (r *VirtualMachineRepository) UpdateStatus(ctx context.Context, id, status, lastError string, checkedAt any) error {
	_, err := r.database.Save(ctx, "virtual-machines", id, map[string]any{
		"status":          status,
		"last_error":      lastError,
		"last_checked_at": checkedAt,
	}, false)

	return err
}