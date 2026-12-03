package integrations

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
)

func JenkinsJobPath(job string) (string, error) {
	parts := strings.Split(job, "/")

	if len(parts) > 20 || len(job) > 1000 {
		return "", fmt.Errorf("invalid jenkins job")
	}

	path := ""

	for _, part := range parts {
		if strings.TrimSpace(part) == "" || part == "." || part == ".." {
			return "", fmt.Errorf("invalid jenkins job")
		}

		path += "/job/" + url.PathEscape(part)
	}

	return path, nil
}

func JenkinsBuildDetails(ctx context.Context, cfg Config, job string, number int64, console bool) (Result, error) {
	if err := ready(cfg); err != nil {
		return Result{}, err
	}

	if number <= 0 {
		return Result{}, fmt.Errorf("invalid jenkins build number")
	}

	path, err := JenkinsJobPath(job)

	if err != nil {
		return Result{}, err
	}

	path += "/" + strconv.FormatInt(number, 10)

	if console {
		return do(ctx, cfg, http.MethodGet, path+"/consoleText", "", nil)
	}

	return do(ctx, cfg, http.MethodGet, path+"/api/json?tree=number,displayName,result,building,duration,estimatedDuration,timestamp", "", nil)
}

func JenkinsCI(ctx context.Context, cfg Config, job, version string) (bool, error) {
	result, err := JenkinsLastBuild(ctx, cfg, job)

	if err != nil {
		return false, err
	}

	if !result.OK {
		return false, fmt.Errorf("jenkins CI returned HTTP %d", result.Status)
	}

	if result.Data["result"] != "SUCCESS" || result.Data["building"] != false {
		return false, nil
	}

	actions, _ := result.Data["actions"].([]any)

	for _, entry := range actions {
		action, _ := entry.(map[string]any)
		params, _ := action["parameters"].([]any)

		for _, entry := range params {
			param, _ := entry.(map[string]any)

			if param["name"] == "RELEASE_VERSION" && param["value"] == version && version != "" {
				return true, nil
			}
		}
	}

	return false, nil
}

func JenkinsQueueID(location string) (string, error) {
	u, err := url.Parse(location)

	if err != nil {
		return "", fmt.Errorf("invalid jenkins queue location")
	}

	parts := strings.Split(strings.Trim(u.Path, "/"), "/")
	n := len(parts)

	if n < 3 || parts[n-3] != "queue" || parts[n-2] != "item" {
		return "", fmt.Errorf("jenkins queue location missing")
	}

	id, err := strconv.ParseInt(parts[n-1], 10, 64)

	if err != nil || id <= 0 {
		return "", fmt.Errorf("invalid jenkins queue ID")
	}

	return strconv.FormatInt(id, 10), nil
}

func JenkinsDeploymentStatus(ctx context.Context, cfg Config, job, reference, deploymentID string) (string, string, error) {
	if err := ready(cfg); err != nil {
		return "", reference, err
	}

	kind, id, ok := strings.Cut(reference, ":")
	number, err := strconv.ParseInt(id, 10, 64)

	if !ok || err != nil || number <= 0 || (kind != "queue" && kind != "build") {
		return "", reference, fmt.Errorf("deployment requires reconciliation: missing provider reference")
	}

	if kind == "queue" {
		result, err := do(ctx, cfg, http.MethodGet, "/queue/item/"+id+"/api/json", "", nil)

		if err != nil || !result.OK {
			return "", reference, fmt.Errorf("jenkins queue unavailable: HTTP %d", result.Status)
		}

		if result.Data["cancelled"] == true {
			return "cancelled", reference, nil
		}

		executable, _ := result.Data["executable"].(map[string]any)
		build, _ := executable["number"].(float64)

		if build <= 0 {
			return "running", reference, nil
		}

		id = strconv.FormatInt(int64(build), 10)
		reference = "build:" + id
	}

	path, err := JenkinsJobPath(job)

	if err != nil {
		return "", reference, err
	}

	result, err := do(ctx, cfg, http.MethodGet, path+"/"+id+"/api/json", "", nil)

	if err != nil || !result.OK {
		return "", reference, fmt.Errorf("jenkins build unavailable: HTTP %d", result.Status)
	}

	matched := false
	actions, _ := result.Data["actions"].([]any)

	for _, entry := range actions {
		action, _ := entry.(map[string]any)
		parameters, _ := action["parameters"].([]any)

		for _, entry := range parameters {
			parameter, _ := entry.(map[string]any)

			if parameter["name"] == "DEPLOYMENT_ID" && parameter["value"] == deploymentID && deploymentID != "" {
				matched = true
			}
		}
	}

	if !matched {
		return "", reference, fmt.Errorf("jenkins build does not match deployment ID")
	}

	if result.Data["building"] == true {
		return "running", reference, nil
	}

	switch result.Data["result"] {
	case "SUCCESS":
		return "succeeded", reference, nil
	case "FAILURE", "UNSTABLE":
		return "failed", reference, nil
	case "ABORTED", "NOT_BUILT":
		return "cancelled", reference, nil
	default:
		return "", reference, fmt.Errorf("jenkins build result unavailable")
	}
}