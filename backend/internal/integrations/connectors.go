package integrations

import (
	"context"
	"fmt"
	"net/http"
	"net/http/cookiejar"
	"net/url"

	"golang.org/x/net/publicsuffix"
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

	jar, err := cookiejar.New(&cookiejar.Options{PublicSuffixList: publicsuffix.List})

	if err != nil {
		return Result{}, err
	}

	client := *httpClient
	client.Jar = jar
	crumb, err := doWithClient(ctx, &client, cfg, http.MethodGet, "/crumbIssuer/api/json", "", nil, nil)

	if err == nil && crumb.OK && crumb.Data != nil {
		if field, ok := crumb.Data["crumbRequestField"].(string); ok {

			if value, ok := crumb.Data["crumb"].(string); ok {
				return doWithClient(ctx, &client, cfg, http.MethodPost, path, "", nil, map[string]string{field: value})
			}
		}
	}

	return doWithClient(ctx, &client, cfg, http.MethodPost, path, "", nil, nil)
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

	result, err := do(ctx, cfg, http.MethodPost, "/topics/"+url.PathEscape(topic), "application/vnd.kafka.json.v2+json", body)

	if err == nil && result.OK {
		offsets, _ := result.Data["offsets"].([]any)

		if len(offsets) == 0 {
			result.OK = false
			result.Message = "Kafka не вернула подтверждение записи сообщения. Проверьте состояние топика."
		}

		for _, item := range offsets {
			entry, ok := item.(map[string]any)

			if !ok || entry["error_code"] != nil || entry["offset"] == nil {
				result.OK = false
				result.Message = "Kafka не записала сообщение. Проверьте доступность раздела и права публикации."
			}
		}
	}

	return result, err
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