package logging

import (
	"bufio"
	"errors"
	"github.com/google/uuid"
	"io"
	"log/slog"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime/debug"
	"strings"
	"time"
)

func New(level, path string) (*slog.Logger, io.Closer, error) {

	if err := os.MkdirAll(filepath.Dir(path), 0750); err != nil {
		return nil, nil, err
	}
	file, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)

	if err != nil {
		return nil, nil, err
	}
	info, err := file.Stat()
	if err != nil {
		return nil, nil, errors.Join(err, file.Close())
	}
	writer := &rotatingFile{file: file, path: path, size: info.Size()}
	var l slog.Level

	switch level {
	case "debug":
		l = slog.LevelDebug
	case "warn":
		l = slog.LevelWarn
	case "error":
		l = slog.LevelError
	default:
		l = slog.LevelInfo
	}

	return slog.New(slog.NewJSONHandler(io.MultiWriter(os.Stdout, writer), &slog.HandlerOptions{Level: l})), writer, nil
}

type responseWriter struct {
	http.ResponseWriter
	status int
	bytes  int
}

func (w *responseWriter) WriteHeader(status int) {

	if status >= 100 && status < 200 {
		w.ResponseWriter.WriteHeader(status)
		return
	}

	if w.status != 0 {
		return
	}
	w.status = status
	w.ResponseWriter.WriteHeader(status)
}

func (w *responseWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

func (w *responseWriter) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	hijacker, ok := w.ResponseWriter.(http.Hijacker)

	if !ok {
		return nil, nil, errors.New("response writer does not support hijacking")
	}

	if w.status == 0 {
		w.status = http.StatusSwitchingProtocols
	}

	return hijacker.Hijack()
}

func safePath(path string) string {
	const prefix = "/api/frontend/auth/invite/"

	if strings.HasPrefix(path, prefix) {
		parts := strings.SplitN(strings.TrimPrefix(path, prefix), "/", 2)
		path = prefix + "[redacted]"

		if len(parts) == 2 && parts[1] == "accept" {
			path += "/accept"
		}
	}

	return path
}

func (w *responseWriter) Write(data []byte) (int, error) {

	if w.status == 0 {
		w.status = http.StatusOK
	}
	n, err := w.ResponseWriter.Write(data)
	w.bytes += n

	return n, err
}

func Middleware(logger *slog.Logger, next http.Handler) http.Handler {

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		id := r.Header.Get("X-Request-ID")

		if _, err := uuid.Parse(id); err != nil {
			id = uuid.NewString()
		}
		w.Header().Set("X-Request-ID", id)
		started := time.Now()
		rw := &responseWriter{ResponseWriter: w}
		defer func() {

			if recovered := recover(); recovered != nil {
				logger.Error("panic recovered", "request_id", id, "stack", string(debug.Stack()))

				if rw.status == 0 {
					http.Error(rw, "internal server error", http.StatusInternalServerError)
				}
			}

			if rw.status == 0 {
				rw.status = http.StatusOK
			}
			level := slog.LevelInfo

			if rw.status >= http.StatusInternalServerError {
				level = slog.LevelError
			} else if rw.status >= http.StatusBadRequest {
				level = slog.LevelWarn
			}

			logger.Log(r.Context(), level, "http request", "request_id", id, "method", r.Method, "path", safePath(r.URL.Path), "status", rw.status, "bytes", rw.bytes, "duration_ms", time.Since(started).Milliseconds())
		}()
		next.ServeHTTP(rw, r)
	})
}