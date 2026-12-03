package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/lib/pq"
)

var selectPattern = regexp.MustCompile(`(?is)^\s*select\s+(\*|[a-z_][a-z0-9_]*(?:\s*,\s*[a-z_][a-z0-9_]*)*)\s+from\s+([a-z_][a-z0-9_]*)(?:\s+where\s+([a-z_][a-z0-9_]*)\s*(=|!=|<>|<=|>=|<|>|like|ilike)\s*('(?:[^']|'')*'|-?[0-9]+(?:\.[0-9]+)?|true|false))?(?:\s+order\s+by\s+([a-z_][a-z0-9_]*)(?:\s+(asc|desc))?)?(?:\s+limit\s+([0-9]+))?\s*;?\s*$`)

type DatabaseSelect struct {
	Entity     string
	Fields     []string
	Filter     string
	Operator   string
	Value      any
	Order      string
	Descending bool
	Limit      int
}

func ParseDatabaseSelect(input string) (DatabaseSelect, error) {
	query := DatabaseSelect{Limit: 100}

	if len(input) > 8192 {
		return query, errors.New("Запрос не должен превышать 8 КБ")
	}

	parts := selectPattern.FindStringSubmatch(input)

	if parts == nil {
		return query, errors.New("Поддерживается SELECT поля FROM таблица [WHERE поле оператор значение] [ORDER BY поле ASC|DESC] [LIMIT 1..200]. Функции, JOIN и несколько запросов не поддерживаются")
	}

	query.Entity = strings.ReplaceAll(strings.ToLower(parts[2]), "_", "-")

	if parts[1] != "*" {
		for _, field := range strings.Split(parts[1], ",") {
			query.Fields = append(query.Fields, strings.ToLower(strings.TrimSpace(field)))
		}
	}

	query.Filter, query.Operator = strings.ToLower(parts[3]), strings.ToUpper(parts[4])

	if query.Filter != "" {
		value := parts[5]

		if strings.HasPrefix(value, "'") {
			query.Value = strings.ReplaceAll(value[1:len(value)-1], "''", "'")
		} else {
			query.Value = strings.ToLower(value)
		}
	}

	query.Order, query.Descending = strings.ToLower(parts[6]), strings.EqualFold(parts[7], "desc")

	if parts[8] != "" {
		limit, err := strconv.Atoi(parts[8])

		if err != nil || limit < 1 || limit > 200 {
			return query, errors.New("LIMIT должен быть от 1 до 200")
		}

		query.Limit = limit
	}

	return query, nil
}

func (p *Postgres) DatabaseQuery(ctx context.Context, query DatabaseSelect, scope map[string]string) (map[string]any, error) {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	name, err := table(query.Entity)

	if err != nil {
		return nil, err
	}

	columns, err := p.columns(ctx, name)

	if err != nil {
		return nil, err
	}

	fields := []string{}

	for _, field := range query.Fields {
		if !columns[field] {
			return nil, fmt.Errorf("Неизвестная колонка: %s", field)
		}

		fields = append(fields, pq.QuoteIdentifier(field))
	}

	projection := "record.*"

	if len(fields) > 0 {
		projection = strings.Join(fields, ", ")
	}

	condition, args, err := recordScope(query.Entity, scope, 0)

	if err != nil {
		return nil, err
	}

	if query.Filter != "" {
		if !columns[query.Filter] {
			return nil, fmt.Errorf("Неизвестная колонка: %s", query.Filter)
		}

		args = append(args, query.Value)
		condition += fmt.Sprintf(" and record.%s %s $%d", pq.QuoteIdentifier(query.Filter), query.Operator, len(args))
	}

	order := ""

	if query.Order != "" {
		if !columns[query.Order] {
			return nil, fmt.Errorf("Неизвестная колонка: %s", query.Order)
		}

		order = " order by " + pq.QuoteIdentifier(query.Order)

		if query.Descending {
			order += " desc"
		}
	}

	args = append(args, query.Limit+1)
	statement := fmt.Sprintf("select %s from %s record where true%s%s limit $%d", projection, pq.QuoteIdentifier(name), condition, order, len(args))
	tx, err := p.Pool.BeginTxx(ctx, &sql.TxOptions{ReadOnly: true})

	if err != nil {
		return nil, err
	}

	defer tx.Rollback()

	if _, err = tx.ExecContext(ctx, "SET LOCAL statement_timeout = '2000ms'"); err != nil {
		return nil, err
	}

	rows, err := tx.QueryxContext(ctx, statement, args...)

	if err != nil {
		return nil, err
	}

	defer rows.Close()
	types, err := rows.ColumnTypes()

	if err != nil {
		return nil, err
	}

	resultColumns := []map[string]string{}

	for _, field := range types {
		resultColumns = append(resultColumns, map[string]string{"name": field.Name(), "type": field.DatabaseTypeName()})
	}

	values := [][]any{}
	truncated := false
	size := 0

	for rows.Next() {
		if len(values) == query.Limit {
			truncated = true
			break
		}

		row, err := rows.SliceScan()

		if err != nil {
			return nil, err
		}

		for i, value := range row {
			if bytes, ok := value.([]byte); ok {
				row[i] = string(bytes)
			}

			size += len(fmt.Sprint(row[i]))
		}

		if size > 1<<20 {
			truncated = true
			break
		}

		values = append(values, row)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return map[string]any{"columns": resultColumns, "rows": values, "truncated": truncated}, nil
}