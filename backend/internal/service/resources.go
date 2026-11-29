package service

import (
	"io"
	"log/slog"
	"net/http"
)

const qemuResponseLimit = 64 * 1024

func closeResource(name string, resource io.Closer) {
	if resource == nil {
		return
	}

	if err := resource.Close(); err != nil {
		slog.Warn("resource close failed", "resource", name, "error", err)
	}
}

func closeBody(response *http.Response) {
	if response == nil || response.Body == nil {
		return
	}

	closeResource("http response body", response.Body)
}