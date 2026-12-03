package api

import (
	"bufio"
	"context"
	"crypto/tls"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

func (a *API) virtualMachineConsole(w http.ResponseWriter, r *http.Request) {
	if !a.vmAuthorized(w, r) {
		return
	}

	id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/virtual-machines/"), "/console")

	if _, err := uuid.Parse(id); err != nil {
		writeError(w, 400, "invalid VM")
		return
	}

	vm, err := a.postgres.Get(r.Context(), "virtual-machines", id)

	if err != nil || vm["host"] != "vm-qemu" {
		writeError(w, 404, "VM not found")
		return
	}

	lease, err := a.postgres.ReserveResource(r.Context(), "terminal", 0)

	if err != nil {
		writeStoreError(w, err)
		return
	}

	defer a.postgres.ReleaseResource(lease)
	endpoint, err := url.Parse(os.Getenv("QEMU_CONTROL_URL"))

	if err != nil || endpoint.Host == "" {
		writeError(w, 503, "controller not configured")
		return
	}

	address := endpoint.Host

	if endpoint.Port() == "" {
		port := "80"

		if endpoint.Scheme == "https" {
			port = "443"
		}

		address = net.JoinHostPort(endpoint.Hostname(), port)
	}

	dialer := &net.Dialer{Timeout: 10 * time.Second}
	var upstream net.Conn

	if endpoint.Scheme == "https" {
		upstream, err = (&tls.Dialer{NetDialer: dialer, Config: &tls.Config{MinVersion: tls.VersionTLS12}}).DialContext(r.Context(), "tcp", address)
	} else {
		upstream, err = dialer.DialContext(r.Context(), "tcp", address)
	}

	if err != nil {
		writeError(w, 502, "QEMU controller unavailable")
		return
	}

	defer upstream.Close()
	_ = upstream.SetDeadline(time.Now().Add(10 * time.Second))
	query := url.Values{"workspace_id": {fmt.Sprint(vm["workspace_id"])}, "vm_id": {id}}
	_, err = fmt.Fprintf(upstream, "CONNECT /console?%s HTTP/1.1\r\nHost: %s\r\nAuthorization: Bearer %s\r\n\r\n", query.Encode(), endpoint.Host, os.Getenv("QEMU_CONTROL_TOKEN"))
	reader := bufio.NewReader(upstream)
	response, readErr := http.ReadResponse(reader, &http.Request{Method: http.MethodConnect})

	if err != nil || readErr != nil || response.StatusCode != 200 {
		writeError(w, 502, "Консоль недоступна. Запустите VM и подключитесь повторно.")
		return
	}

	_ = upstream.SetDeadline(time.Time{})
	upgrader := websocket.Upgrader{HandshakeTimeout: 10 * time.Second, CheckOrigin: a.sameOriginRequest, Subprotocols: []string{"binary"}}
	client, err := upgrader.Upgrade(w, r, nil)

	if err != nil {
		return
	}

	defer client.Close()
	claims, err := a.claims(r)

	if err != nil {
		return
	}

	userID := claimString(claims, "sub")
	client.SetReadLimit(1 << 20)
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Minute)
	defer cancel()
	stop := context.AfterFunc(ctx, func() { _ = client.Close(); _ = upstream.Close() })
	defer stop()
	watchDone := make(chan struct{})
	go func() {
		defer close(watchDone)
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				checkCtx, checkCancel := context.WithTimeout(ctx, 2*time.Second)
				_, authErr := a.claims(r.WithContext(checkCtx))
				membership, memberErr := a.postgres.Membership(checkCtx, userID, fmt.Sprint(vm["workspace_id"]))
				base, policyErr := a.postgres.AuthorizationPolicy(checkCtx)
				valid := a.postgres.RenewTerminal(checkCtx, lease)
				checkCancel()

				if authErr != nil || memberErr != nil || policyErr != nil || !valid || !workspacePolicy(base, membership).Allows(workspacePolicyRole, "virtual-machines.manage") {
					cancel()
					return
				}

				if err := client.WriteControl(websocket.PingMessage, nil, time.Now().Add(10*time.Second)); err != nil {
					cancel()
					return
				}
			}
		}
	}()
	defer func() { cancel(); <-watchDone }()
	done := make(chan struct{})
	go func() {
		defer close(done)
		defer upstream.Close()
		for {
			kind, data, err := client.ReadMessage()

			if err != nil || kind != websocket.BinaryMessage {
				return
			}

			_ = upstream.SetWriteDeadline(time.Now().Add(10 * time.Second))

			if _, err := upstream.Write(data); err != nil {
				return
			}
		}
	}()
	buffer := make([]byte, 65536)
	for {
		n, err := reader.Read(buffer)

		if n > 0 {
			_ = client.SetWriteDeadline(time.Now().Add(10 * time.Second))

			if writeErr := client.WriteMessage(websocket.BinaryMessage, buffer[:n]); writeErr != nil {
				break
			}
		}

		if err != nil {
			if err != io.EOF {
				cancel()
			}
			break
		}
	}

	_ = client.Close()
	_ = upstream.Close()
	<-done
}