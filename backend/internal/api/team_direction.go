package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
)

func (a *API) teamDirection(w http.ResponseWriter, r *http.Request, userID, stream string) {

	var known bool

	if err := a.postgres.Pool.GetContext(r.Context(), &known, `select exists(select 1 from roles where stream=$1)`, stream); err != nil {
		writeInternalError(w, err)
		return
	}

	if !known {
		writeError(w, statusNotFound, "unknown direction")
		return
	}

	var role, team string
	err := a.postgres.Pool.QueryRowxContext(r.Context(), `select wm.role, coalesce(m.team,'') from workspace_members wm join team_members m on m.id=wm.member_id where wm.user_id=$1 and wm.workspace_id=current_workspace()`, userID).Scan(&role, &team)

	if err != nil {
		writeError(w, statusInternalServerError, "Не удалось определить команду")
		return
	}

	if !a.policy.Allows(workspacePolicyRole, "team-direction.manage") {
		writeError(w, statusForbidden, "forbidden")
		return
	}

	queries := []struct{ key, table, predicate string }{
		{"members", "team_members", "x.team=$1"},
		{"tasks", "tasks", "x.assignee_name in (select name from team_members where team=$1)"},
		{"defects", "defects", "(x.assignee_name in (select name from team_members where team=$1) or x.linked_task_id in (select id from tasks where assignee_name in (select name from team_members where team=$1)))"},
		{"cases", "test_cases", "(x.assignee_name in (select name from team_members where team=$1) or x.linked_task_id in (select id from tasks where assignee_name in (select name from team_members where team=$1)))"},
		{"services", "services", "x.team=$1"},
		{"files", "code_files", "x.task_id in (select id from tasks where assignee_name in (select name from team_members where team=$1))"},
	}
	const teamNames = "select m.name from team_members m where m.team=$1 and trim(m.name)<>'' and not exists(select 1 from team_members other where other.name=m.name and other.id<>m.id)"
	result := map[string]any{"team": team, "stream": stream}

	for _, q := range queries {
		var raw []byte
		predicate := strings.ReplaceAll(q.predicate, "select name from team_members where team=$1", teamNames)

		if team == "" {
			predicate = "true"
		}

		query := fmt.Sprintf("select coalesce(json_agg(row_to_json(x)), '[]'::json) from %s x where x.stream=$2 and %s", q.table, predicate)

		if err := a.postgres.Pool.QueryRowxContext(r.Context(), query, team, stream).Scan(&raw); err != nil {
			writeError(w, statusInternalServerError, "Не удалось загрузить обзор команды")
			return
		}

		result[q.key] = json.RawMessage(raw)
	}

	writeJSON(w, 200, result)
}