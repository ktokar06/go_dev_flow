package integrations

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
)

func JenkinsBuild(ctx context.Context, cfg Config, job string, params map[string]string) (Result, error) {

	if err := ready(cfg); err != nil {
		return Result{Message: err.Error()}, err
	}

	if job == "" {
		return Result{Message: "job is required"}, fmt.Errorf("job is required")
	}
	jobPath, err := JenkinsJobPath(job)

	if err != nil {
		return Result{}, err
	}

	path := jobPath + "/build"

	if len(params) > 0 {
		values := url.Values{}

		for key, value := range params {
			values.Set(key, value)
		}
		path = jobPath + "/buildWithParameters?" + values.Encode()
	}
	crumb, err := do(ctx, cfg, http.MethodGet, "/crumbIssuer/api/json", "", nil)

	if err == nil && crumb.OK && crumb.Data != nil {
		if field, ok := crumb.Data["crumbRequestField"].(string); ok {

			if value, ok := crumb.Data["crumb"].(string); ok {
				return doWithHeaders(ctx, cfg, http.MethodPost, path, "", nil, map[string]string{field: value})
			}
		}
	}

	return do(ctx, cfg, http.MethodPost, path, "", nil)
}

func JenkinsLastBuild(ctx context.Context, cfg Config, job string) (Result, error) {

	if err := ready(cfg); err != nil {
		return Result{Message: err.Error()}, err
	}

	path, err := JenkinsJobPath(job)

	if err != nil {
		return Result{}, err
	}

	return do(ctx, cfg, http.MethodGet, path+"/lastBuild/api/json", "", nil)
}

func KafkaPublish(ctx context.Context, cfg Config, topic string, key string, value any) (Result, error) {

	if err := ready(cfg); err != nil {
		return Result{Message: err.Error()}, err
	}

	if topic == "" {
		return Result{Message: "topic is required"}, fmt.Errorf("topic is required")
	}
	body := map[string]any{"records": []map[string]any{{"key": key, "value": value}}}

	return do(ctx, cfg, http.MethodPost, "/topics/"+url.PathEscape(topic), "application/vnd.kafka.json.v2+json", body)
}

func N8NTrigger(ctx context.Context, cfg Config, webhookPath string, payload map[string]any) (Result, error) {

	if err := ready(cfg); err != nil {
		return Result{Message: err.Error()}, err
	}

	if webhookPath == "" {
		return Result{Message: "webhook path is required"}, fmt.Errorf("webhook path is required")
	}

	return do(ctx, cfg, http.MethodPost, "/webhook/"+url.PathEscape(webhookPath), "", payload)
}