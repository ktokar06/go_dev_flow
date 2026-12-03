package integrations

import (
	"context"
	"encoding/xml"
	"fmt"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"strings"

	"golang.org/x/net/publicsuffix"
)

type jenkinsPipeline struct {
	XMLName          xml.Name          `xml:"flow-definition"`
	Description      string            `xml:"description"`
	KeepDependencies bool              `xml:"keepDependencies"`
	Definition       jenkinsDefinition `xml:"definition"`
	Disabled         bool              `xml:"disabled"`
}

type jenkinsDefinition struct {
	Class      string `xml:"class,attr"`
	Script     string `xml:"script"`
	Sandbox    bool   `xml:"sandbox"`
	ScriptPath string `xml:"scriptPath,omitempty"`
}

func JenkinsPipelineConfig(ctx context.Context, cfg Config, job string) (Result, error) {
	if err := ready(cfg); err != nil {
		return Result{}, err
	}

	path, err := JenkinsJobPath(job)

	if err != nil {
		return Result{}, err
	}

	result, err := do(ctx, cfg, http.MethodGet, path+"/config.xml", "", nil)

	if err != nil || !result.OK {
		return result, err
	}

	raw, _ := result.Data["body"].(string)
	raw = strings.TrimPrefix(raw, "\ufeff")

	if strings.HasPrefix(raw, "<?xml ") {
		if end := strings.Index(raw, "?>"); end >= 0 {
			raw = raw[end+2:]
		}
	}

	var pipeline jenkinsPipeline

	if err := xml.Unmarshal([]byte(raw), &pipeline); err != nil {
		return Result{OK: true, Status: result.Status, Data: map[string]any{"kind": "other", "job": job}}, nil
	}

	result.Data = map[string]any{"job": job, "kind": "pipeline", "definition": pipeline.Definition.Class, "script": pipeline.Definition.Script, "sandbox": pipeline.Definition.Sandbox, "script_path": pipeline.Definition.ScriptPath}
	return result, nil
}

func JenkinsCreatePipeline(ctx context.Context, cfg Config, job, script string) (Result, error) {
	if err := ready(cfg); err != nil {
		return Result{}, err
	}

	if strings.TrimSpace(script) == "" || len(script) > 256<<10 {
		return Result{}, fmt.Errorf("pipeline script must be between 1 and 262144 bytes")
	}

	jobPath, err := JenkinsJobPath(job)

	if err != nil {
		return Result{}, err
	}

	existing, err := do(ctx, cfg, http.MethodGet, jobPath+"/api/json?tree=name", "", nil)

	if err != nil {
		return Result{}, err
	}

	if existing.OK {
		return Result{Status: http.StatusConflict, Message: "Задание с таким именем уже существует"}, nil
	}

	if existing.Status != http.StatusNotFound {
		return existing, nil
	}

	parent, name := "", job

	if index := strings.LastIndex(job, "/"); index >= 0 {
		name = job[index+1:]
		parent, err = JenkinsJobPath(job[:index])

		if err != nil {
			return Result{}, err
		}
	}

	payload, err := xml.Marshal(jenkinsPipeline{Definition: jenkinsDefinition{Class: "org.jenkinsci.plugins.workflow.cps.CpsFlowDefinition", Script: script, Sandbox: true}})

	if err != nil {
		return Result{}, err
	}

	jar, err := cookiejar.New(&cookiejar.Options{PublicSuffixList: publicsuffix.List})

	if err != nil {
		return Result{}, err
	}

	client := *httpClient
	client.Jar = jar
	headers := map[string]string{}
	crumb, err := doWithClient(ctx, &client, cfg, http.MethodGet, "/crumbIssuer/api/json", "", nil, nil)

	if err != nil {
		return Result{}, err
	}

	if crumb.OK {
		field, _ := crumb.Data["crumbRequestField"].(string)
		value, _ := crumb.Data["crumb"].(string)

		if field != "" && value != "" {
			headers[field] = value
		}
	} else if crumb.Status != http.StatusNotFound {
		return crumb, nil
	}

	return doWithClient(ctx, &client, cfg, http.MethodPost, parent+"/createItem?name="+url.QueryEscape(name), "application/xml", payload, headers)
}