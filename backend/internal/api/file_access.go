package api

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"godevflow/backend/internal/store"
)

func (a *API) canReadFile(r *http.Request, claims jwt.MapClaims, uri string) bool {
	var owner bool

	if err := a.postgres.Pool.QueryRowxContext(r.Context(), `select exists(select 1 from uploaded_files where file_uri=$1 and user_id=$2)`, uri, claims["sub"]).Scan(&owner); err != nil {
		return false
	}

	if owner {
		return true
	}

	attachment, err := json.Marshal([]map[string]string{{"file_uri": uri}})

	if err != nil {
		return false
	}

	var linked bool
	role := claimString(claims, "role")
	stream, _ := a.policy.Stream(role)
	assigneeScoped := a.policy.Allows(role, "scope.assignee")
	query := `select exists(select 1 from documents d where attachments @> $1::jsonb and ($4='' or exists(select 1 from team_members m where m.id=d.owner_id and DOCUMENT_OWNER_SCOPE)))
		or exists(select 1 from projects where attachments @> $1::jsonb)
		or exists(select 1 from defects d where attachments @> $1::jsonb and ($4='' or (not $2 and d.stream=$4) or ($2 and exists(select 1 from team_members m where m.id=d.assignee_id and m.stream=$4))))
		or exists(select 1 from team_members where photo_uri=$3)
		or exists(select 1 from file_attachments f where f.file_uri=$3 and
			(f.project_id is not null or f.release_id is not null
			or exists(select 1 from tasks t where t.id=f.task_id and ($4='' or t.stream=$4))
			or exists(select 1 from defects d where d.id=f.defect_id and ($4='' or (not $2 and d.stream=$4) or ($2 and exists(select 1 from team_members m where m.id=d.assignee_id and m.stream=$4))))
			or exists(select 1 from documents d where d.id=f.document_id and ($4='' or exists(select 1 from team_members m where m.id=d.owner_id and DOCUMENT_OWNER_SCOPE)))))`
	query = strings.ReplaceAll(query, "stream=$4", "stream=any(string_to_array($4,','))")
	query = strings.ReplaceAll(query, "DOCUMENT_OWNER_SCOPE", store.MemberStreamCondition("m", "$4"))
	err = a.postgres.Pool.QueryRowxContext(r.Context(), query, string(attachment), assigneeScoped, uri, stream).Scan(&linked)

	return err == nil && linked
}

func (a *API) validFileReferences(r *http.Request, claims jwt.MapClaims, data map[string]any) bool {

	for _, key := range []string{"file_uri", "photo_uri"} {
		if uri, ok := data[key].(string); ok && uri != "" && !a.canReadFile(r, claims, uri) {
			return false
		}
	}

	if raw, present := data["attachments"]; present && raw != nil {
		items, ok := raw.([]any)

		if !ok {
			return false
		}

		for _, rawItem := range items {
			item, ok := rawItem.(map[string]any)

			if !ok {
				return false
			}

			uri, ok := item["file_uri"].(string)

			if !ok || uri == "" || !a.canReadFile(r, claims, uri) {
				return false
			}
		}
	}

	return true
}