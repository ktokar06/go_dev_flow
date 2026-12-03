package api

import (
	"github.com/golang-jwt/jwt/v5"
	"godevflow/backend/internal/store"
	"strconv"
)

func (a *API) entityScope(entity string, claims jwt.MapClaims, role string) map[string]string {
	if entity == "team-checkins" && a.workspace != nil && a.workspace.Role == store.WorkspaceMember {
		return map[string]string{"member_id": a.workspace.MemberID}
	}

	if entity == "access-requests" && !a.policy.Allows(role, "access-requests.manage-all") {
		return map[string]string{
			"__request_user_id": claimString(claims, "sub"),
			"__request_email":   claimString(claims, "email"),
			"__request_role":    role,
		}
	}

	stream, restricted := a.policy.Stream(role)

	if !restricted {
		return nil
	}

	if store.HasParentScope(entity) {
		return map[string]string{store.ParentStream: stream, store.ParentAssignee: strconv.FormatBool(a.policy.Allows(role, "scope.assignee"))}
	}

	switch entity {
	case "test-cases", "defects":
		if a.policy.Allows(role, "scope.assignee") {
			return map[string]string{"__assignee_stream": stream}
		}

		return map[string]string{"__streams": stream}
	case "documents":
		return map[string]string{"__owner_stream": stream}
	case "tasks", "services", "code-files":
		return map[string]string{"__streams": stream}
	default:
		return nil
	}
}