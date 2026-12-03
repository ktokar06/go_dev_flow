package integrations

import (
	"context"
	"net/http"
	"net/url"
)

func InspectResource(ctx context.Context, cfg Config, resource string) (Result, error) {
	if err := ready(cfg); err != nil {
		return Result{}, err
	}

	switch cfg.Key {
	case "jenkins":
		path, err := JenkinsJobPath(resource)
		if err != nil {
			return Result{}, err
		}
		return do(ctx, cfg, http.MethodGet, path+"/api/json?tree="+url.QueryEscape("name,color,buildable,inQueue,lastBuild[number,result,building,duration,timestamp],builds[number,result,building,duration,timestamp]{0,20}"), "", nil)
	case "kafka":
		return do(ctx, cfg, http.MethodGet, "/topics/"+url.PathEscape(resource), "application/vnd.kafka.v2+json", nil)
	case "n8n":
		return doWithHeaders(ctx, cfg, http.MethodGet, "/api/v1/workflows/"+url.PathEscape(resource), "", nil, map[string]string{"X-N8N-API-KEY": cfg.Token})
	default:
		return Result{}, ErrDisabled
	}
}

func KafkaBrokers(ctx context.Context, cfg Config) (Result, error) {
	if err := ready(cfg); err != nil {
		return Result{}, err
	}

	return do(ctx, cfg, http.MethodGet, "/brokers", "application/vnd.kafka.v2+json", nil)
}