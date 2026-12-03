package store

import (
	"fmt"
	"strings"
)

func recordScope(entity string, scope map[string]string, offset int) (string, []any, error) {
	conditions := []string{}
	args := []any{}

	for key, value := range scope {
		if key == "__request_email" || key == "__request_role" || key == ParentAssignee {
			continue
		}

		args = append(args, value)
		parameter := fmt.Sprintf("$%d", offset+len(args))

		switch key {
		case ParentStream:
			condition, err := parentScope(entity, parameter, scope[ParentAssignee] == "true")
			if err != nil {
				return "", nil, err
			}
			conditions = append(conditions, condition)
		case "stream":
			conditions = append(conditions, "record.stream="+parameter)
		case "__streams":
			conditions = append(conditions, "record.stream=any(string_to_array("+parameter+",','))")
		case "__assignee_stream":
			if entity != "test-cases" && entity != "defects" {
				return "", nil, ErrInvalidRecord
			}
			conditions = append(conditions, "exists(select 1 from team_members tm where tm.id=record.assignee_id and tm.stream="+parameter+")")
		case "__owner_stream":
			if entity != "documents" {
				return "", nil, ErrInvalidRecord
			}
			conditions = append(conditions, "exists(select 1 from team_members tm where tm.id=record.owner_id and "+MemberStreamCondition("tm", parameter)+")")
		case "__request_user_id":
			if entity != "access-requests" {
				return "", nil, ErrInvalidRecord
			}
			args = append(args, scope["__request_email"], scope["__request_role"])
			conditions = append(conditions, fmt.Sprintf("(record.requester_id=%s or (record.recipient_email=$%d and record.approver_role=$%d))", parameter, offset+len(args)-1, offset+len(args)))
		default:
			return "", nil, ErrInvalidRecord
		}
	}

	if len(conditions) == 0 {
		return "", args, nil
	}

	return " and " + strings.Join(conditions, " and "), args, nil
}

func MemberStreamCondition(alias, parameter string) string {
	return "(" + alias + ".stream=any(string_to_array(" + parameter + ",',')) or exists(select 1 from workspace_members wm cross join lateral jsonb_array_elements_text(wm.professional_roles) specialization(role) where wm.member_id=" + alias + ".id and (case specialization.role when 'dba' then 'database' else specialization.role end=any(string_to_array(" + parameter + ",',')) or (specialization.role='fullstack' and string_to_array(" + parameter + ",',') && ARRAY['frontend','backend']))))"
}