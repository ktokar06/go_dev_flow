package store

import "context"

type TimeReport struct {
	TaskCount     int64   `db:"task_count" json:"task_count"`
	TaskHours     float64 `db:"task_hours" json:"task_hours"`
	EstimateHours float64 `db:"estimate_hours" json:"estimate_hours"`
	ReleaseCount  int64   `db:"release_count" json:"release_count"`
	ReleaseHours  float64 `db:"release_hours" json:"release_hours"`
}

func (p *Postgres) ProjectTimeReport(ctx context.Context, project string, taskScope map[string]string) (TimeReport, error) {
	var report TimeReport
	condition, args, err := recordScope("tasks", taskScope, 1)

	if err != nil {
		return report, err
	}

	args = append([]any{project}, args...)
	err = p.Pool.GetContext(ctx, &report, `select
		(select count(*) from tasks record where record.project_id=$1`+condition+`) task_count,
		(select coalesce(sum(record.spent_hours),0) from tasks record where record.project_id=$1`+condition+`) task_hours,
		(select coalesce(sum(record.estimate_hours),0) from tasks record where record.project_id=$1`+condition+`) estimate_hours,
		(select count(*) from releases where project_id=$1) release_count,
		(select coalesce(sum(w.hours),0) from release_worklog w join releases r on r.id=w.release_id where r.project_id=$1) release_hours`, args...)
	return report, err
}