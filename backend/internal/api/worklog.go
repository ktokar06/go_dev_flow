package api

import "net/http"

func (a *API) canEditWorklog(r *http.Request, entity, id, member string) bool {
	if entity != "task-worklog" && entity != "release-worklog" {
		return true
	}

	item, err := a.postgres.Get(r.Context(), entity, id)
	return err == nil && member != "" && item["author_id"] == member
}