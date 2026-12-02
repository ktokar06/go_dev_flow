package integrations

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"
)

func HistoryStep(ctx context.Context, cfg Config, cursor HistoryCursor) ([]HistoryRun, HistoryCursor, error) {
	if err := ready(cfg); err != nil {
		return nil, cursor, err
	}

	if cursor.Complete {
		return nil, cursor, nil
	}

	if !cursor.Initialized {
		cursor.Initialized = true
		cursor.Pending = []HistoryTask{{}}
	}

	if cfg.Key == "n8n" {
		return n8nHistoryStep(ctx, cfg, cursor)
	}

	if cfg.Key != "jenkins" || len(cursor.Pending) == 0 {
		return nil, cursor, fmt.Errorf("invalid history provider or cursor")
	}

	task := cursor.Pending[len(cursor.Pending)-1]
	cursor.Pending = append([]HistoryTask(nil), cursor.Pending[:len(cursor.Pending)-1]...)

	if task.Depth > 20 {
		return nil, cursor, fmt.Errorf("jenkins folder depth exceeds 20")
	}

	if task.Builds {
		return jenkinsBuildHistoryStep(ctx, cfg, cursor, task)
	}

	var page struct {
		Jobs []struct {
			Name  string `json:"name"`
			Class string `json:"_class"`
		} `json:"jobs"`
	}

	query := url.Values{"tree": {fmt.Sprintf("jobs[name,_class]{%d,%d}", task.Offset, task.Offset+100)}}

	if err := historyPage(ctx, cfg, task.Path+"/api/json?"+query.Encode(), &page); err != nil {
		return nil, cursor, err
	}

	if page.Jobs == nil {
		return nil, cursor, fmt.Errorf("jenkins jobs are missing from history response")
	}

	if len(page.Jobs) == 100 {
		next := task
		next.Offset += 100
		cursor.Pending = append(cursor.Pending, next)
	}

	for i := len(page.Jobs) - 1; i >= 0; i-- {
		job := page.Jobs[i]

		if job.Name == "" {
			return nil, cursor, fmt.Errorf("jenkins job name is missing")
		}

		cursor.Pending = append(cursor.Pending, HistoryTask{
			Path:   task.Path + "/job/" + url.PathEscape(job.Name),
			Name:   strings.TrimPrefix(task.Name+"/"+job.Name, "/"),
			Builds: !strings.Contains(job.Class, "Folder") && !strings.Contains(job.Class, "MultiBranch"),
			Depth:  task.Depth + 1,
		})
	}

	cursor.Complete = len(cursor.Pending) == 0

	return nil, cursor, nil
}

func historyPage(ctx context.Context, cfg Config, path string, target any) error {
	headers := map[string]string{}

	if cfg.Key == "n8n" {
		headers["X-N8N-API-KEY"] = cfg.Token
		cfg.Username, cfg.Token = "", ""
	}

	result, err := doWithHeaders(ctx, cfg, http.MethodGet, path, "", nil, headers)

	if err != nil {
		return err
	}

	if !result.OK {
		return fmt.Errorf("history API returned HTTP %d", result.Status)
	}

	if result.Data == nil || result.Data["body"] != nil {
		return fmt.Errorf("history API returned invalid JSON")
	}

	data, err := json.Marshal(result.Data)

	if err != nil {
		return err
	}

	return json.Unmarshal(data, target)
}

func jenkinsBuildHistoryStep(ctx context.Context, cfg Config, cursor HistoryCursor, task HistoryTask) ([]HistoryRun, HistoryCursor, error) {
	var page struct {
		Builds []struct {
			Number    int64  `json:"number"`
			Result    string `json:"result"`
			Building  bool   `json:"building"`
			Timestamp int64  `json:"timestamp"`
			Duration  int64  `json:"duration"`
		} `json:"builds"`
	}

	query := url.Values{"tree": {fmt.Sprintf("builds[number,result,building,timestamp,duration]{%d,%d}", task.Offset, task.Offset+100)}}

	if err := historyPage(ctx, cfg, task.Path+"/api/json?"+query.Encode(), &page); err != nil {
		return nil, cursor, err
	}

	if page.Builds == nil {
		return nil, cursor, fmt.Errorf("jenkins builds are missing from history response")
	}

	runs := make([]HistoryRun, 0, len(page.Builds))

	for _, build := range page.Builds {
		if build.Number <= 0 || build.Timestamp <= 0 {
			return nil, cursor, fmt.Errorf("jenkins build identity or timestamp is invalid")
		}

		status := "info"

		switch build.Result {
		case "SUCCESS":
			status = "success"
		case "FAILURE", "UNSTABLE":
			status = "failed"
		case "ABORTED", "NOT_BUILT":
			status = "warning"
		}

		runs = append(runs, HistoryRun{
			ExternalID: fmt.Sprintf("%s#%d", task.Path, build.Number),
			Name:       fmt.Sprintf("%s #%d", task.Name, build.Number),
			Status:     status,
			StartedAt:  time.UnixMilli(build.Timestamp),
			Payload:    map[string]any{"job": task.Name, "number": build.Number, "result": build.Result, "building": build.Building, "duration_ms": build.Duration},
		})
	}

	if len(page.Builds) == 100 {
		task.Offset += 100
		cursor.Pending = append(cursor.Pending, task)
	}

	cursor.Complete = len(cursor.Pending) == 0
	cursor.Imported += len(runs)

	return runs, cursor, nil
}

func n8nHistoryStep(ctx context.Context, cfg Config, cursor HistoryCursor) ([]HistoryRun, HistoryCursor, error) {
	query := url.Values{"limit": {"100"}, "includeData": {"false"}}

	if cursor.NextCursor != "" {
		query.Set("cursor", cursor.NextCursor)
	}

	var page struct {
		Data []struct {
			ID         string `json:"id"`
			WorkflowID string `json:"workflowId"`
			Status     string `json:"status"`
			StartedAt  string `json:"startedAt"`
			StoppedAt  string `json:"stoppedAt"`
		} `json:"data"`
		NextCursor string `json:"nextCursor"`
	}

	if err := historyPage(ctx, cfg, "/api/v1/executions?"+query.Encode(), &page); err != nil {
		return nil, cursor, err
	}

	if page.Data == nil || (page.NextCursor != "" && page.NextCursor == cursor.NextCursor) {
		return nil, cursor, fmt.Errorf("invalid n8n history page or repeated cursor")
	}

	runs := make([]HistoryRun, 0, len(page.Data))

	for _, execution := range page.Data {
		started, err := time.Parse(time.RFC3339Nano, execution.StartedAt)

		if err != nil || execution.ID == "" {
			return nil, cursor, fmt.Errorf("n8n execution identity or timestamp is invalid")
		}

		status := "info"

		switch execution.Status {
		case "success":
			status = "success"
		case "error", "crashed":
			status = "failed"
		case "canceled":
			status = "warning"
		}

		runs = append(runs, HistoryRun{ExternalID: execution.ID, Name: "Workflow " + execution.WorkflowID + " / " + execution.ID, Status: status, StartedAt: started,
			Payload: map[string]any{"execution_id": execution.ID, "workflow_id": execution.WorkflowID, "status": execution.Status, "stopped_at": execution.StoppedAt}})
	}

	cursor.Pending = nil
	cursor.NextCursor = page.NextCursor
	cursor.Complete = page.NextCursor == ""
	cursor.Imported += len(runs)

	return runs, cursor, nil
}