package api

import "context"

func (a *API) validScopeAssignment(ctx context.Context, entity string, data map[string]any, scope map[string]string) bool {
	for marker, field := range map[string]string{"__owner_stream": "owner_id", "__assignee_stream": "assignee_id"} {
		if _, restricted := scope[marker]; !restricted {
			continue
		}

		if _, supplied := data[field]; supplied && !a.itemInScope(ctx, entity, data, scope) {
			return false
		}
	}

	return true
}