const fields = {
	Project:
		"key name methodology project_type status owner_name owner_id progress team_size repo start_date target_date description workflow attachments salary_visible",
	TeamMember:
		"name company team team_lead email phone role stream specialty seniority employment_status state capacity_hours load progress hire_date photo_uri bio salary_visible",
	Meeting:
		"title type date start_time duration project_id organizer_name link notes",
	Task: "title project_id project_name status priority assignee_name assignee_id estimate_hours due_date sprint_id blocked parent_id description stream environment issue_key type story_points labels epic rank",
	TestCase:
		"code title project_id stream type priority status last_result assignee_name assignee_id linked_task_id steps expected description preconditions test_data actual steps_done",
	Defect: "title project_id severity status stream assignee_name assignee_id test_case_code attachments linked_task_id build environment description steps expected actual preconditions test_data report",
	TestRun:
		"name project_id build environment status total passed failed skipped duration started_at",
	Release:
		"version name project_id environment target_date notes ci_job deploy_job rollback_job",
	Document:
		"title type status version owner_name owner_id project_id summary content attachments",
	Sprint: "project_id name status goal start_date end_date",
	ProjectMember: "project_id member_id project_role stream",
	TaskComment: "task_id body",
	TaskWorklog: "task_id hours note work_date",
	TeamCheckin:
		"load progress state current_task note daily_rating daily_comment checkin_date",
	TaskLink: "task_id linked_task_id link_type",
	DefectComment: "defect_id body",
	TestCaseComment: "test_case_id body",
	DocumentComment: "document_id body",
	ReleaseComment: "release_id body",
	ReleaseWorklog: "release_id hours note work_date",
	CodeFile:
		"project_id task_id stream path language branch status lines content",
	FileAttachment:
		"project_id task_id defect_id release_id document_id name file_uri mime size_bytes",
	AccessRequest:
		"type resource recipient_email subject message status decision_note",
	Service:
		"name stream kind owner_name owner_id team status version url description meta",
	DbMigration: "version title sql_up sql_down",
};

export function writableFields(entity, data) {
	if (!fields[entity]) return data;
	const allowed = new Set(fields[entity].split(" "));
	return Object.fromEntries(
		Object.entries(data).filter(([key]) => allowed.has(key)),
	);
}