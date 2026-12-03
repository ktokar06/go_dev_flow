package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"godevflow/backend/internal/service"
)

const (
	terminalIdleTimeout  = 60 * time.Second
	terminalPingInterval = 20 * time.Second
	terminalWriteTimeout = 10 * time.Second
	terminalReadLimit    = 64 * 1024
)

type terminalControl struct {
	Type string `json:"type"`
	Data string `json:"data"`
	Cols int    `json:"cols"`
	Rows int    `json:"rows"`
}

func (a *API) sameOriginRequest(r *http.Request) bool {
	origin := r.Header.Get("Origin")

	if origin == "" {
		return false
	}

	parsed, err := url.Parse(origin)

	if err != nil || parsed.Host == "" || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.User != nil || parsed.Path != "" || parsed.RawQuery != "" || parsed.Fragment != "" || parsed.ForceQuery {
		return false
	}

	if a.corsOrigin != "" && strings.EqualFold(a.corsOrigin, origin) {
		return true
	}

	scheme := "http"

	if r.TLS != nil {
		scheme = "https"
	}

	return parsed.Scheme == scheme && strings.EqualFold(parsed.Host, r.Host)
}

func (a *API) virtualMachineTerminal(w http.ResponseWriter, r *http.Request) {
	ctx, cancelSession := context.WithTimeout(r.Context(), 15*time.Minute)
	defer cancelSession()
	r = r.WithContext(ctx)
	id := strings.Trim(strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/virtual-machines/"), "/terminal"), "/")

	if _, err := uuid.Parse(id); err != nil {
		writeError(w, statusBadRequest, "invalid machine id")
		return
	}

	token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")

	if token == "" {
		writeError(w, statusUnauthorized, "unauthorized")
		return
	}

	r.Header.Set("Authorization", "Bearer "+token)
	authCtx, cancelAuth := context.WithTimeout(r.Context(), 5*time.Second)
	authRequest := r.WithContext(authCtx)
	defer cancelAuth()

	if !a.vmAuthorized(w, authRequest) {
		return
	}

	claims, err := a.claims(authRequest)

	if err != nil {
		writeError(w, statusUnauthorized, "unauthorized")
		return
	}

	cols, _ := strconv.Atoi(r.URL.Query().Get("cols"))
	lease, err := a.postgres.ReserveResource(authCtx, "terminal", 0)

	if err != nil {
		writeStoreError(w, err)
		return
	}

	defer a.postgres.ReleaseResource(lease)
	rows, _ := strconv.Atoi(r.URL.Query().Get("rows"))

	terminalUpgrader := websocket.Upgrader{
		HandshakeTimeout: 10 * time.Second,
		ReadBufferSize:   4096,
		WriteBufferSize:  16384,
		CheckOrigin:      a.sameOriginRequest,
		Subprotocols:     []string{"gdf-terminal"},
	}
	conn, err := terminalUpgrader.Upgrade(w, r, nil)

	if err != nil {
		slog.Warn("terminal upgrade failed", "error", err)
		return
	}

	defer closeTerminalConnection(conn)
	stopClose := context.AfterFunc(r.Context(), func() { closeTerminalConnection(conn) })
	defer stopClose()

	var writeMu sync.Mutex
	send := func(kind string, payload any) {
		writeMu.Lock()
		defer writeMu.Unlock()

		if err := conn.SetWriteDeadline(time.Now().Add(terminalWriteTimeout)); err != nil {
			return
		}

		if err := conn.WriteJSON(map[string]any{"type": kind, "data": payload}); err != nil {
			slog.Debug("terminal message write failed", "error", err)
		}
	}

	terminal, vm, err := a.vmService.OpenTerminal(r.Context(), id, cols, rows)

	if err != nil {
		slog.Warn("terminal setup failed", "request_id", w.Header().Get("X-Request-ID"), "vm_id", id)
		message := err.Error()

		if errors.Is(err, service.ErrVMNotFound) {
			message = "VM не найдена"
		}

		send("error", message)
		return
	}

	defer terminal.Close()
	watchCtx, stopWatch := context.WithCancel(r.Context())
	watchDone := make(chan struct{})
	go func() {
		defer close(watchDone)
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		ping := time.NewTicker(terminalPingInterval)
		defer ping.Stop()

		for {
			select {
			case <-ping.C:
				if err := conn.WriteControl(websocket.PingMessage, nil, time.Now().Add(terminalWriteTimeout)); err != nil {
					closeTerminalConnection(conn)
					terminal.Close()
					return
				}
			case <-watchCtx.Done():
				return
			case <-ticker.C:
				checkCtx, cancel := context.WithTimeout(watchCtx, 2*time.Second)
				_, authErr := a.claims(r.WithContext(checkCtx))
				membership, memberErr := a.postgres.Membership(checkCtx, claimString(claims, "sub"), fmt.Sprint(vm["workspace_id"]))
				base, policyErr := a.postgres.AuthorizationPolicy(checkCtx)
				validLease := a.postgres.RenewTerminal(checkCtx, lease)
				cancel()

				if authErr != nil || memberErr != nil || policyErr != nil || !validLease || !workspacePolicy(base, membership).Allows(workspacePolicyRole, "virtual-machines.manage") {
					closeTerminalConnection(conn)
					terminal.Close()
					return
				}
			}
		}
	}()
	defer func() { stopWatch(); <-watchDone }()
	a.audit(r.Context(), claims, "terminal_open", "virtual-machines", id)
	send("ready", map[string]any{"host": vm["host"], "username": vm["username"]})

	done := make(chan struct{})
	go func() {
		defer close(done)
		buffer := make([]byte, 16384)

		for {
			n, readErr := terminal.Stdout.Read(buffer)

			if n > 0 {
				writeMu.Lock()
				writeErr := conn.SetWriteDeadline(time.Now().Add(terminalWriteTimeout))

				if writeErr == nil {
					writeErr = conn.WriteMessage(websocket.BinaryMessage, buffer[:n])
				}

				writeMu.Unlock()

				if writeErr != nil {
					return
				}
			}

			if readErr != nil {
				return
			}
		}
	}()

	exitDone := make(chan struct{})
	go func() {
		defer close(exitDone)
		<-done
		send("exit", "Сеанс завершён")
		writeMu.Lock()

		if err := conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseNormalClosure, ""), time.Now().Add(time.Second)); err != nil {
			slog.Debug("terminal close frame failed", "error", err)
		}

		writeMu.Unlock()
		closeTerminalConnection(conn)
	}()
	defer func() {
		closeTerminalConnection(conn)
		terminal.Close()
		<-done
		<-exitDone
	}()

	conn.SetReadLimit(terminalReadLimit)
	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(time.Now().Add(terminalIdleTimeout))
	})

	for {
		if err := conn.SetReadDeadline(time.Now().Add(terminalIdleTimeout)); err != nil {
			return
		}

		kind, data, readErr := conn.ReadMessage()

		if readErr != nil {
			return
		}

		if kind == websocket.BinaryMessage {

			if _, err := terminal.Stdin.Write(data); err != nil {
				return
			}

			continue
		}

		var control terminalControl

		if json.Unmarshal(data, &control) != nil {
			continue
		}

		switch control.Type {
		case "input":
			if _, err := terminal.Stdin.Write([]byte(control.Data)); err != nil {
				return
			}
		case "resize":
			if err := terminal.Resize(control.Cols, control.Rows); err != nil {
				slog.Debug("terminal resize failed", "error", err)
			}
		case "ping":
			send("pong", nil)
		}
	}
}

func closeTerminalConnection(conn *websocket.Conn) {
	if err := conn.Close(); err != nil && !errors.Is(err, net.ErrClosed) {
		slog.Debug("terminal connection close failed", "error", err)
	}
}