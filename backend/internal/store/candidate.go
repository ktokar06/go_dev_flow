package store

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/jmoiron/sqlx"
)

func validateCandidate(ctx context.Context, tx *sqlx.Tx, entity, id string, data map[string]any, create bool, scope map[string]string) error {
	name, err := table(entity)

	if err != nil {
		return err
	}

	raw, err := json.Marshal(data)

	if err != nil {
		return err
	}

	args := []any{string(raw)}
	source := "$1::jsonb"

	if !create {
		key, keyArgs, err := recordKey(entity, id, len(args))

		if err != nil {
			return err
		}

		args = append(args, keyArgs...)
		source = fmt.Sprintf("(select to_jsonb(existing) from %s existing where %s) || $1::jsonb", name, key)
	}

	condition, scopeArgs, err := recordScope(entity, scope, len(args))

	if err != nil {
		return err
	}

	args = append(args, scopeArgs...)
	stream := scope["stream"]

	if stream == "" {
		stream = scope["__streams"]
	}

	if stream == "" {
		stream = scope["__assignee_stream"]
	}

	field := ""

	switch entity {
	case "tasks":
		field = "parent_id"
	case "test-cases", "defects":
		field = "linked_task_id"
	case "code-files":
		field = "task_id"
	}

	if field != "" && stream != "" {
		args = append(args, stream)
		condition += fmt.Sprintf(" and (record.%s is null or exists(select 1 from tasks parent where parent.id=record.%s and parent.stream=any(string_to_array($%d,','))))", field, field, len(args))
	}

	var allowed bool
	query := fmt.Sprintf("select exists(select 1 from jsonb_populate_record(null::%s, %s) record where true%s)", name, source, condition)

	if err := tx.GetContext(ctx, &allowed, query, args...); err != nil {
		return err
	}

	if !allowed {
		return ErrInvalidRecord
	}

	return nil
}