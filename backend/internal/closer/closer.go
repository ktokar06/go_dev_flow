package closer

import (
	"database/sql"
	"errors"
	"io"
	"log/slog"
)

func Close(name string, resource io.Closer) {
	if resource == nil {
		return
	}

	if err := resource.Close(); err != nil {
		slog.Warn("resource close failed", "resource", name, "error", err)
	}
}

func Rollback(name string, rollback func() error) {
	if err := rollback(); err != nil && !errors.Is(err, sql.ErrTxDone) {
		slog.Warn("transaction rollback failed", "transaction", name, "error", err)
	}
}