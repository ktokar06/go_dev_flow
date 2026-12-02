package store

import "fmt"

const ParentStream = "__parent_stream"
const ParentAssignee = "__parent_assignee"

func HasParentScope(entity string) bool {
	switch entity {
	case "task-comments", "task-history", "task-worklog", "task-links", "defect-comments", "defect-history", "test-case-comments", "file-attachments":
		return true
	default:
		return false
	}
}

func parentScope(entity, parameter string, assignee bool) (string, error) {
	task := "exists(select 1 from tasks parent where parent.id=record.task_id and parent.stream=" + parameter + ")"
	defectCondition := "parent.stream=" + parameter
	if assignee {
		defectCondition = "exists(select 1 from team_members member where member.id=parent.assignee_id and member.stream=" + parameter + ")"
	}
	switch entity {
	case "task-comments", "task-history", "task-worklog":
		return task, nil
	case "task-links":
		return task + " and exists(select 1 from tasks parent where parent.id=record.linked_task_id and parent.stream=" + parameter + ")", nil
	case "defect-comments", "defect-history":
		return "exists(select 1 from defects parent where parent.id=record.defect_id and " + defectCondition + ")", nil
	case "test-case-comments":
		return "exists(select 1 from test_cases parent where parent.id=record.test_case_id and " + defectCondition + ")", nil
	case "file-attachments":
		return fmt.Sprintf("(record.project_id is not null or record.release_id is not null or %s or exists(select 1 from defects parent where parent.id=record.defect_id and %s) or exists(select 1 from documents parent join team_members member on member.id=parent.owner_id where parent.id=record.document_id and member.stream=%s))", task, defectCondition, parameter), nil
	default:
		return "", ErrInvalidRecord
	}
}