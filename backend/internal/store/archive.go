package store

import (
	"context"
	"database/sql"
	"fmt"
	"strings"
)

var archiveEntities = map[string]bool{
	"projects":         true,
	"team-members":     true,
	"meetings":         true,
	"tasks":            true,
	"test-cases":       true,
	"defects":          true,
	"test-runs":        true,
	"releases":         true,
	"documents":        true,
	"sprints":          true,
	"code-files":       true,
	"services":         true,
	"virtual-machines": true,
}

func CanArchive(entity string) bool {
	return archiveEntities[entity]
}

func archiveScope(entity string, scope map[string]string) (string, []any, error) {
	conditions := []string{}
	args := []any{}

	for key, value := range scope {
		args = append(args, value)
		parameter := fmt.Sprintf("$%d", len(args)+2)

		switch key {
		case "stream":
			conditions = append(conditions, "record.stream="+parameter)
		case "__assignee_stream":
			if entity != "test-cases" && entity != "defects" {
				return "", nil, ErrInvalidRecord
			}
			conditions = append(conditions, "exists(select 1 from team_members tm where tm.name=record.assignee_name and tm.stream="+parameter+")")
		case "__owner_stream":
			if entity != "documents" {
				return "", nil, ErrInvalidRecord
			}
			conditions = append(conditions, "exists(select 1 from team_members tm where tm.name=record.owner_name and tm.stream="+parameter+")")
		default:
			return "", nil, ErrInvalidRecord
		}
	}

	if len(conditions) == 0 {
		return "", args, nil
	}

	return " and " + strings.Join(conditions, " and "), args, nil
}

func (p *Postgres) Archive(ctx context.Context, entity, id string, archived bool, scope map[string]string) error {
	if !CanArchive(entity) {
		return ErrInvalidRecord
	}
	name, err := table(entity)

	if err != nil {
		return err
	}
	condition, scopeArgs, err := archiveScope(entity, scope)

	if err != nil {
		return err
	}
	args := append([]any{id, archived}, scopeArgs...)
	result, err := p.Pool.ExecContext(ctx, fmt.Sprintf("update %s as record set archived_at=case when $2 then now() else null end where record.id=$1%s", name, condition), args...)

	if err != nil {
		return err
	}
	count, err := result.RowsAffected()

	if err != nil {
		return err
	}

	if count != 1 {
		return sql.ErrNoRows
	}

	return nil
}