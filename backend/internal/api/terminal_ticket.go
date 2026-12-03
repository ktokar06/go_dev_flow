package api

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

func (a *API) issueTerminalTicket(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.Header().Set("Allow", "POST")
		writeError(w, 405, "use POST")
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	r = r.WithContext(ctx)
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, 401, "unauthorized")
		return
	}

	id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/api/virtual-machines/"), "/terminal-ticket")

	if _, err := uuid.Parse(id); err != nil {
		writeError(w, 400, "invalid VM")
		return
	}

	workspace := r.Header.Get("X-Workspace-ID")
	user := claimString(claims, "sub")

	if workspace == "" {
		if err := a.postgres.Pool.GetContext(ctx, &workspace, `select coalesce(active_workspace_id::text,'') from users where id=$1`, user); err != nil {
			writeInternalError(w, err)
			return
		}
	}

	membership, err := a.postgres.Membership(ctx, user, workspace)

	if err != nil {
		writeError(w, 403, "membership required")
		return
	}

	if !workspacePolicy(a.policy, membership).Allows(workspacePolicyRole, "virtual-machines.manage") {
		writeError(w, 403, "forbidden")
		return
	}

	scoped, closeScope, err := a.postgres.Workspace(ctx, workspace, user)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	_, err = scoped.Get(ctx, "virtual-machines", id)
	closeScope()

	if err != nil {
		writeStoreError(w, err)
		return
	}

	raw := make([]byte, 32)

	if _, err := rand.Read(raw); err != nil {
		writeInternalError(w, err)
		return
	}

	ticket := hex.EncodeToString(raw)
	hash := sha256.Sum256([]byte(ticket))
	_, err = a.postgres.Pool.ExecContext(ctx, `insert into terminal_tickets(token_hash,workspace_id,user_id,vm_id,auth_version,expires_at) select $1,$2,id,$3,auth_version,now()+interval '30 seconds' from users where id=$4`, hex.EncodeToString(hash[:]), workspace, id, user)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, 201, map[string]any{"ticket": ticket, "expires_in": 30, "workspace_id": workspace})
}

func (a *API) consumeTerminalTicket(r *http.Request) bool {
	if r.Method != http.MethodGet || !websocket.IsWebSocketUpgrade(r) || !a.sameOriginRequest(r) {
		return false
	}

	ticket := ""

	for _, protocol := range websocket.Subprotocols(r) {
		if strings.HasPrefix(protocol, "gdf-ticket.") {
			ticket = strings.TrimPrefix(protocol, "gdf-ticket.")
		}
	}

	if len(ticket) != 64 {
		return false
	}

	id := strings.TrimSuffix(strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/api/virtual-machines/"), "/terminal"), "/console")

	if _, err := uuid.Parse(id); err != nil {
		return false
	}

	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	hash := sha256.Sum256([]byte(ticket))
	var user, workspace, email string
	var version int64
	err := a.postgres.Pool.QueryRowxContext(ctx, `delete from terminal_tickets t using users u,workspace_members m where t.token_hash=$1 and t.vm_id=$2 and t.expires_at>now() and u.id=t.user_id and u.auth_version=t.auth_version and m.user_id=u.id and m.workspace_id=t.workspace_id returning u.id,t.workspace_id,u.email,u.auth_version`, hex.EncodeToString(hash[:]), id).Scan(&user, &workspace, &email, &version)

	if err != nil {
		return false
	}

	token, err := a.token(user, email, "user", version)

	if err != nil {
		return false
	}

	r.Header = r.Header.Clone()
	r.Header.Set("Authorization", "Bearer "+token)
	r.Header.Set("X-Workspace-ID", workspace)
	return true
}