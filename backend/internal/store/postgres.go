package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"godevflow/backend/internal/closer"
	"godevflow/backend/internal/secrets"
	"log/slog"
	"math"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

type Postgres struct {
	Pool         Database
	Runtime      *sqlx.DB
	SecretCipher *secrets.Cipher
}

var ErrInvalidRecord = errors.New("invalid record")

func recordIdentity(entity string, item map[string]any) {

	if entity == "project-members" {
		item["id"] = fmt.Sprint(item["project_id"]) + ":" + fmt.Sprint(item["member_id"])
	}
}

func recordKey(entity, id string, offset int) (string, []any, error) {
	keys, values := []string{"id"}, []string{id}

	if entity == "project-members" {
		keys, values = []string{"project_id", "member_id"}, strings.Split(id, ":")
	}

	if len(values) != len(keys) {
		return "", nil, ErrInvalidRecord
	}

	parts, args := []string{}, []any{}

	for i, key := range keys {
		if _, err := uuid.Parse(values[i]); err != nil {
			return "", nil, ErrInvalidRecord
		}

		parts = append(parts, fmt.Sprintf("%s=$%d", key, offset+i+1))
		args = append(args, values[i])
	}

	return strings.Join(parts, " and "), args, nil
}

var tables = map[string]string{
	"projects": "projects", "team-members": "team_members", "meetings": "meetings", "tasks": "tasks",
	"test-cases": "test_cases", "defects": "defects", "test-runs": "test_runs", "releases": "releases",
	"documents": "documents", "integration-events": "integration_events",
	"document-comments": "document_comments",
	"sprints":           "sprints", "project-members": "project_members", "task-comments": "task_comments",
	"task-history": "task_history", "task-worklog": "task_worklog", "task-links": "task_links",
	"defect-comments": "defect_comments", "test-case-comments": "test_case_comments", "defect-history": "defect_history", "release-comments": "release_comments",
	"release-history": "release_history", "release-worklog": "release_worklog", "code-files": "code_files",
	"file-attachments": "file_attachments", "notifications": "notifications", "team-checkins": "team_checkins",
	"project-invites": "project_invites",
	"access-requests": "access_requests",
	"services":        "services", "db-migrations": "db_migrations",
	"virtual-machines":  "virtual_machines",
	"release-gate-runs": "release_gate_runs", "release-approvals": "release_approvals", "release-deployments": "release_deployments", "audit-logs": "audit_logs",
}

func NewPostgres(ctx context.Context, url string) (*Postgres, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	pool, err := sqlx.ConnectContext(ctx, "postgres", url)

	if err != nil {
		return nil, err
	}

	maxConnections := 20

	if raw := os.Getenv("DB_MAX_OPEN_CONNS"); raw != "" {
		value, parseErr := strconv.Atoi(raw)

		if parseErr != nil || value < 1 || value > 100 {
			closer.Close("database", pool)
			return nil, errors.New("DB_MAX_OPEN_CONNS must be between 1 and 100")
		}

		maxConnections = value
	}

	pool.SetMaxOpenConns(maxConnections)
	pool.SetMaxIdleConns(min(5, maxConnections))
	pool.SetConnMaxIdleTime(5 * time.Minute)
	pool.SetConnMaxLifetime(30 * time.Minute)

	return &Postgres{Pool: pool}, nil
}

func (p *Postgres) Close() {
	if p.Runtime != nil {
		closer.Close("runtime database", p.Runtime)
	}

	if err := p.Pool.Close(); err != nil {
		slog.Error("database close failed", "error", err)
	}
}

func HasEntity(entity string) bool {
	_, ok := tables[entity]

	return ok
}

func table(entity string) (string, error) {
	value, ok := tables[entity]

	if !ok {
		return "", fmt.Errorf("unsupported entity: %s", entity)
	}

	return value, nil
}

func (p *Postgres) List(ctx context.Context, entity string, filter map[string]string, limit int) ([]map[string]any, error) {
	items, _, err := p.ListPage(ctx, entity, filter, 1, limit, "-created_date")

	return items, err
}

func (p *Postgres) ListPage(ctx context.Context, entity string, filter map[string]string, page, pageSize int, sort string) ([]map[string]any, int, error) {
	name, err := table(entity)

	if err != nil {
		return nil, 0, err
	}

	columns, err := p.columns(ctx, name)

	if err != nil {
		return nil, 0, err
	}

	if page < 1 {
		page = 1
	}

	if pageSize < 1 {
		pageSize = 50
	}

	if pageSize > 100000 {
		pageSize = 100000
	}

	if page-1 > math.MaxInt/pageSize {
		return nil, 0, ErrInvalidRecord
	}

	query := fmt.Sprintf("select row_to_json(row) from (select * from %s as record", name)
	args := []any{}
	where := []string{}
	scope := map[string]string{}

	for key, value := range filter {
		if strings.HasPrefix(key, "__") {
			scope[key] = value
		}
	}

	condition, scopeArgs, err := recordScope(entity, scope, 0)

	if err != nil {
		return nil, 0, err
	}

	if condition != "" {
		where = append(where, strings.TrimPrefix(condition, " and "))
		args = append(args, scopeArgs...)
	}

	for key, value := range filter {
		if strings.HasPrefix(key, "__") {
			continue
		}

		if !columns[key] || value == "" || value == "all" {
			continue
		}

		args = append(args, value)
		where = append(where, fmt.Sprintf("%s = $%d", pq.QuoteIdentifier(key), len(args)))
	}

	if len(where) > 0 {
		query += " where " + strings.Join(where, " and ")
	}

	order := "created_date"
	direction := "desc"

	if strings.HasPrefix(sort, "-") {
		sort = strings.TrimPrefix(sort, "-")
	} else if sort != "" {
		direction = "asc"
	}

	if columns[sort] {
		order = sort
	}

	if !columns[order] {

		switch {
		case order == "created_at" && columns["created_date"]:
			order = "created_date"
		case columns["created_at"]:
			order = "created_at"
		case columns["created_date"]:
			order = "created_date"
		default:
			order = "id"
		}
	}

	query += " order by " + pq.QuoteIdentifier(order) + " " + direction + " nulls last"

	if columns["id"] && order != "id" {
		query += ", id"
	} else if name == "project_members" {
		query += ", project_id, member_id"
	}

	query += " limit $" + fmt.Sprint(len(args)+1) + " offset $" + fmt.Sprint(len(args)+2) + ") row"
	args = append(args, pageSize, (page-1)*pageSize)
	rows, err := p.Pool.QueryxContext(ctx, query, args...)

	if err != nil {
		return nil, 0, err
	}

	defer closer.Close("sql rows", rows)
	result := []map[string]any{}

	for rows.Next() {
		var raw []byte

		if err := rows.Scan(&raw); err != nil {
			return nil, 0, err
		}

		item := map[string]any{}

		if err := json.Unmarshal(raw, &item); err != nil {
			return nil, 0, err
		}

		recordIdentity(entity, item)
		result = append(result, item)
	}

	if err := rows.Err(); err != nil {
		return nil, 0, err
	}

	if err := rows.Close(); err != nil {
		return nil, 0, err
	}

	var total int
	countQuery := fmt.Sprintf("select count(*) from %s as record", name)

	if len(where) > 0 {
		countQuery += " where " + strings.Join(where, " and ")
	}

	if err := p.Pool.GetContext(ctx, &total, countQuery, args[:len(args)-2]...); err != nil {
		return nil, 0, err
	}

	return result, total, rows.Err()
}

func (p *Postgres) Get(ctx context.Context, entity, id string, scopes ...map[string]string) (map[string]any, error) {
	name, err := table(entity)

	if err != nil {
		return nil, err
	}

	var raw []byte
	where, args, err := recordKey(entity, id, 0)

	if err != nil {
		return nil, err
	}

	condition := ""

	if len(scopes) > 0 {
		var scopeArgs []any
		condition, scopeArgs, err = recordScope(entity, scopes[0], len(args))

		if err != nil {
			return nil, err
		}

		args = append(args, scopeArgs...)
	}

	if err = p.Pool.GetContext(ctx, &raw, fmt.Sprintf("select row_to_json(record) from %s as record where %s%s", name, where, condition), args...); err != nil {
		return nil, err
	}

	item := map[string]any{}
	err = json.Unmarshal(raw, &item)
	recordIdentity(entity, item)

	return item, err
}

func (p *Postgres) Save(ctx context.Context, entity, id string, data map[string]any, create bool, scopes ...map[string]string) (map[string]any, error) {
	name, err := table(entity)

	if err != nil {
		return nil, err
	}

	if id == "" && entity != "project-members" {
		id = uuid.NewString()
		data["id"] = id
	}

	known, err := p.columns(ctx, name)

	if err != nil {
		return nil, err
	}

	if !create && entity == "project-members" {

		for _, key := range []string{"project_id", "member_id"} {
			if _, exists := data[key]; exists {
				return nil, ErrInvalidRecord
			}
		}
	}

	for key := range data {

		if !known[key] {
			delete(data, key)
		}
	}

	for key, value := range data {
		if text, ok := value.(string); ok && text == "" {
			if create {
				delete(data, key)
			} else {
				data[key] = nil
			}
		}
	}

	var executor interface {
		GetContext(context.Context, any, string, ...any) error
	} = p.Pool
	var tx *sqlx.Tx

	if entity == "tasks" || (len(scopes) > 0 && len(scopes[0]) > 0) {
		tx, err = p.Pool.BeginTxx(ctx, &sql.TxOptions{Isolation: sql.LevelSerializable})

		if err != nil {
			return nil, err
		}

		defer closer.Rollback("scoped record", tx.Rollback)
		executor = tx

		if len(scopes) > 0 && len(scopes[0]) > 0 {
			if err := validateCandidate(ctx, tx, entity, id, data, create, scopes[0]); err != nil {
				return nil, err
			}
		}
	}

	if !create {
		delete(data, "id")

		for _, column := range []string{"updated_date", "updated_at"} {
			if known[column] {
				data[column] = time.Now().UTC()
			}
		}
	}

	for key, value := range data {

		if key == "labels" && entity == "tasks" {
			data[key] = pq.Array(value)
			continue
		}

		switch value.(type) {
		case map[string]any, []any, []string, []int:
			raw, err := json.Marshal(value)

			if err != nil {
				return nil, err
			}
			data[key] = string(raw)
			continue
		}

	}

	var query string
	var args []any

	if create {
		var columns []string
		columns, args = fields(data)

		if len(columns) == 0 {
			return nil, fmt.Errorf("empty record")
		}

		placeholders := make([]string, len(args))

		for i := range args {
			placeholders[i] = fmt.Sprintf("$%d", i+1)
		}

		query = fmt.Sprintf("insert into %s (%s) values (%s) returning row_to_json(%s)", name, strings.Join(columns, ","), strings.Join(placeholders, ","), name)
	} else {
		var columns []string
		columns, args = fields(data)

		if len(columns) == 0 {
			return nil, ErrInvalidRecord
		}

		sets := make([]string, len(columns))

		for i, column := range columns {
			sets[i] = fmt.Sprintf("%s=$%d", column, i+1)
		}

		where, keyArgs, err := recordKey(entity, id, len(args))

		if err != nil {
			return nil, err
		}

		args = append(args, keyArgs...)
		condition := ""

		if len(scopes) > 0 {
			var scopeArgs []any
			condition, scopeArgs, err = recordScope(entity, scopes[0], len(args))

			if err != nil {
				return nil, err
			}

			args = append(args, scopeArgs...)
		}

		query = fmt.Sprintf("update %s as record set %s where %s%s returning row_to_json(record)", name, strings.Join(sets, ","), where, condition)
	}

	var raw []byte

	if err = executor.GetContext(ctx, &raw, query, args...); err != nil {
		return nil, err
	}

	item := map[string]any{}

	if err = json.Unmarshal(raw, &item); err != nil {
		return nil, err
	}

	recordIdentity(entity, item)

	if tx != nil {
		if err := tx.Commit(); err != nil {
			return nil, err
		}
	}

	return item, nil
}

func (p *Postgres) Delete(ctx context.Context, entity, id string, scopes ...map[string]string) error {
	name, err := table(entity)

	if err != nil {
		return err
	}

	where, args, err := recordKey(entity, id, 0)

	if err != nil {
		return err
	}

	condition := ""

	if len(scopes) > 0 {
		var scopeArgs []any
		condition, scopeArgs, err = recordScope(entity, scopes[0], len(args))

		if err != nil {
			return err
		}

		args = append(args, scopeArgs...)
	}

	tag, err := p.Pool.ExecContext(ctx, fmt.Sprintf("delete from %s as record where %s%s", name, where, condition), args...)

	if err != nil {
		return err
	}

	count, err := tag.RowsAffected()

	if err == nil && count == 0 {
		return sql.ErrNoRows
	}

	return err
}

func fields(data map[string]any) ([]string, []any) {
	columns := []string{}
	args := []any{}

	for key, value := range data {
		if !allowedColumn(key) || key == "id" && value == "" {
			continue
		}

		columns = append(columns, pq.QuoteIdentifier(key))
		args = append(args, value)
	}

	return columns, args
}

func allowedColumn(value string) bool {

	if value == "" {
		return false
	}

	for _, char := range value {

		switch {
		case char == '_', char >= 'a' && char <= 'z', char >= 'A' && char <= 'Z', char >= '0' && char <= '9':
		default:
			return false
		}
	}

	return true
}

func (p *Postgres) columns(ctx context.Context, table string) (map[string]bool, error) {
	rows, err := p.Pool.QueryxContext(ctx, `select column_name from information_schema.columns where table_schema = current_schema() and table_name = $1`, table)

	if err != nil {
		return nil, err
	}

	defer closer.Close("sql rows", rows)
	known := map[string]bool{}

	for rows.Next() {
		var name string

		if err := rows.Scan(&name); err != nil {
			return nil, err
		}

		known[name] = true
	}

	return known, rows.Err()
}