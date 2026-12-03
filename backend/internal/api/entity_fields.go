package api

import (
	"context"
	"database/sql"
	"strings"

	"github.com/golang-jwt/jwt/v5"
)

var entityWriteFields = map[string]string{
	"projects":           "key name methodology project_type status owner_name progress team_size repo start_date target_date description workflow attachments salary_visible",
	"team-members":       "name company team team_lead email phone role stream specialty seniority employment_status state capacity_hours load progress hire_date photo_uri bio salary_visible",
	"meetings":           "title type date start_time duration project_id organizer_name link notes",
	"tasks":              "title project_id project_name status priority assignee_name estimate_hours due_date sprint_id blocked parent_id description stream environment issue_key type story_points labels epic rank",
	"test-cases":         "code title project_id stream type priority status last_result assignee_name linked_task_id steps expected description preconditions test_data actual steps_done",
	"defects":            "title project_id severity status stream assignee_name test_case_code attachments linked_task_id build environment description steps expected actual preconditions test_data report",
	"test-runs":          "name project_id build environment status total passed failed skipped duration started_at",
	"releases":           "version name project_id environment target_date notes ci_job deploy_job rollback_job",
	"documents":          "title type status version owner_name project_id summary content attachments",
	"sprints":            "project_id name status goal start_date end_date",
	"project-members":    "project_id member_id project_role stream",
	"task-comments":      "task_id body",
	"task-worklog":       "task_id hours note work_date",
	"team-checkins":      "load progress state current_task note daily_rating daily_comment checkin_date",
	"task-links":         "task_id linked_task_id link_type",
	"defect-comments":    "defect_id body",
	"test-case-comments": "test_case_id body",
	"document-comments":  "document_id body",
	"release-comments":   "release_id body",
	"release-worklog":    "release_id hours note work_date",
	"code-files":         "project_id task_id stream path language branch status lines content",
	"file-attachments":   "project_id task_id defect_id release_id document_id name file_uri mime size_bytes",
	"access-requests":    "type resource recipient_email subject message status decision_note",
	"services":           "name stream kind owner_name team status version url description meta",
	"db-migrations":      "version title sql_up sql_down",
}

func validEntityFields(entity string, data map[string]any) bool {
	fields, ok := entityWriteFields[entity]

	if !ok || len(data) == 0 {
		return false
	}

	allowed := " " + fields + " "

	switch entity {
	case "tasks", "defects", "test-cases":
		allowed += "assignee_id "
	case "projects", "documents", "services":
		allowed += "owner_id "
	}

	for key := range data {
		if !strings.Contains(allowed, " "+key+" ") {
			return false
		}
	}

	return true
}

func (a *API) setRecordActor(ctx context.Context, entity string, claims jwt.MapClaims, data map[string]any) error {
	idField, nameField := "", ""

	switch entity {
	case "documents":
		if _, supplied := data["owner_id"]; supplied {
			return nil
		}
		idField, nameField = "owner_id", "owner_name"
	case "team-checkins":
		idField, nameField = "member_id", "member_name"
	case "task-comments", "task-worklog", "defect-comments", "test-case-comments", "document-comments", "release-comments", "release-worklog":
		idField, nameField = "author_id", "author_name"
	case "file-attachments":
		idField = "uploaded_by"
	case "test-cases", "defects", "db-migrations":
		nameField = "author_name"
	case "tasks":
		nameField = "reporter_name"
	default:
		return nil
	}

	var memberID sql.NullString
	var name string

	if err := a.postgres.Pool.QueryRowxContext(ctx, `select m.member_id, coalesce(nullif(u.full_name,''),u.email) from users u join workspace_members m on m.user_id=u.id and m.workspace_id=current_workspace() where u.id=$1`, claimString(claims, "sub")).Scan(&memberID, &name); err != nil {
		return err
	}

	if idField != "" {
		data[idField] = nil

		if memberID.Valid {
			data[idField] = memberID.String
		}
	}

	if nameField != "" {
		data[nameField] = name
	}

	return nil
}