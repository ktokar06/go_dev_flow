package store

import (
	"context"
	"database/sql"

	"github.com/jmoiron/sqlx"
)

type Database interface {
	GetContext(context.Context, any, string, ...any) error

	QueryxContext(context.Context, string, ...any) (*sqlx.Rows, error)

	QueryRowxContext(context.Context, string, ...any) *sqlx.Row

	ExecContext(context.Context, string, ...any) (sql.Result, error)

	BeginTxx(context.Context, *sql.TxOptions) (*sqlx.Tx, error)

	PingContext(context.Context) error

	Close() error
}