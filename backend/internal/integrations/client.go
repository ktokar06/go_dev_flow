package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"godevflow/backend/internal/closer"
	"io"
	"net/http"
	"strings"
	"time"
)

type Config struct {
	Key      string
	BaseURL  string
	Username string
	Token    string
	Enabled  bool
}

type Result struct {
	OK      bool           `json:"ok"`
	Status  int            `json:"status"`
	Message string         `json:"message"`
	Data    map[string]any `json:"data,omitempty"`
}

var ErrDisabled = fmt.Errorf("integration is disabled or base_url is empty")

var httpClient = &http.Client{
	Timeout: 10 * time.Second,
	Transport: &http.Transport{
		DialContext:           dialIntegration,
		TLSHandshakeTimeout:   5 * time.Second,
		ResponseHeaderTimeout: 10 * time.Second,
		IdleConnTimeout:       30 * time.Second,
		MaxIdleConns:          20,
	},
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
}

func ready(cfg Config) error {

	if !cfg.Enabled || strings.TrimSpace(cfg.BaseURL) == "" {
		return ErrDisabled
	}

	return nil
}

func join(base, path string) string {

	return strings.TrimRight(base, "/") + "/" + strings.TrimLeft(path, "/")
}

func do(ctx context.Context, cfg Config, method, path, contentType string, body any) (Result, error) {

	return doWithHeaders(ctx, cfg, method, path, contentType, body, nil)
}

func doWithHeaders(ctx context.Context, cfg Config, method, path, contentType string, body any, extra map[string]string) (Result, error) {
	return doWithClient(ctx, httpClient, cfg, method, path, contentType, body, extra)
}

func doWithClient(ctx context.Context, client *http.Client, cfg Config, method, path, contentType string, body any, extra map[string]string) (Result, error) {
	if err := ValidateURL(cfg.BaseURL); err != nil {
		return Result{}, err
	}

	if err := ValidateCredentialTransport(cfg); err != nil {
		return Result{}, err
	}

	var reader io.Reader

	if body != nil {
		if payload, ok := body.([]byte); ok {
			reader = bytes.NewReader(payload)
		} else {
			payload, err := json.Marshal(body)

			if err != nil {
				return Result{}, err
			}

			reader = bytes.NewReader(payload)
		}
	}

	req, err := http.NewRequestWithContext(ctx, method, join(cfg.BaseURL, path), reader)

	if err != nil {
		return Result{}, err
	}

	if body != nil {

		if contentType == "" {
			contentType = "application/json"
		}

		req.Header.Set("Content-Type", contentType)
	}

	req.Header.Set("Accept", "application/json")

	if strings.HasPrefix(contentType, "application/vnd.kafka") {
		req.Header.Set("Accept", "application/vnd.kafka.v2+json")
	}

	for key, value := range extra {
		req.Header.Set(key, value)
	}

	if extra["X-N8N-API-KEY"] == "" && (cfg.Username != "" || cfg.Token != "") {
		req.SetBasicAuth(cfg.Username, cfg.Token)
	}

	res, err := client.Do(req)

	if err != nil {
		return Result{OK: false, Message: err.Error()}, err
	}

	defer closer.Close("integration response body", res.Body)
	raw, err := io.ReadAll(io.LimitReader(res.Body, (1<<20)+1))

	if err != nil {
		return Result{OK: false, Status: res.StatusCode, Message: "Не удалось прочитать ответ провайдера"}, err
	}

	if len(raw) > 1<<20 {
		return Result{OK: false, Status: res.StatusCode, Message: "Ответ провайдера превышает 1 МБ"}, fmt.Errorf("provider response too large")
	}

	result := Result{OK: res.StatusCode >= 200 && res.StatusCode < 300, Status: res.StatusCode, Message: res.Status}
	data := map[string]any{}

	if len(raw) > 0 && json.Unmarshal(raw, &data) == nil {
		result.Data = data
	} else if len(raw) > 0 {
		result.Data = map[string]any{"body": string(raw)}
	}

	if location := res.Header.Get("Location"); location != "" {

		if result.Data == nil {
			result.Data = map[string]any{}
		}

		result.Data["location"] = location
	}

	return result, nil
}

func Ping(ctx context.Context, cfg Config) (Result, error) {

	if err := ready(cfg); err != nil {
		return Result{OK: false, Message: err.Error()}, err
	}

	path := map[string]string{"jenkins": "/api/json", "kafka": "/topics", "n8n": "/healthz"}[cfg.Key]
	contentType := ""

	if cfg.Key == "kafka" {
		contentType = "application/vnd.kafka.v2+json"
	}

	return do(ctx, cfg, http.MethodGet, path, contentType, nil)
}