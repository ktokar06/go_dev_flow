package api

import (
	"encoding/json"
	"godevflow/backend/internal/closer"
	"math"
	"net/http"
	"strconv"
	"strings"

	"github.com/google/uuid"
	"godevflow/backend/internal/dto"
)

func (a *API) notifications(w http.ResponseWriter, r *http.Request) {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, statusUnauthorized, "unauthorized")
		return
	}

	userID := claims["sub"]
	id := strings.Trim(strings.TrimPrefix(r.URL.Path, "/notifications"), "/")
	const scope = ` from notifications n left join notification_states s on s.notification_id=n.id and s.user_id=$1
		where (n.user_id=$1 or n.user_id is null) and not coalesce(s.hidden,false)`

	if r.Method == http.MethodGet {
		if id != "" && id != "count" {
			var raw json.RawMessage
			err = a.postgres.Pool.QueryRowxContext(r.Context(), `select to_jsonb(n)||jsonb_build_object('read',coalesce(s.read,false))`+scope+` and n.id::text=$2`, userID, id).Scan(&raw)

			if err != nil {
				writeStoreError(w, err)
				return
			}

			writeJSON(w, 200, raw)
			return
		}

		var total int

		if err = a.postgres.Pool.QueryRowxContext(r.Context(), `select count(*)`+scope, userID).Scan(&total); err != nil {
			writeInternalError(w, err)
			return
		}

		if id == "count" {
			writeJSON(w, 200, map[string]int{"count": total})
			return
		}

		page, _ := strconv.Atoi(r.URL.Query().Get("page"))

		if page < 1 {
			page = 1
		}

		size, _ := strconv.Atoi(r.URL.Query().Get("page_size"))

		if size < 1 {
			size, _ = strconv.Atoi(r.URL.Query().Get("limit"))
		}

		if size < 1 {
			size = 50
		}

		if size > 500 {
			size = 500
		}

		if page-1 > math.MaxInt/size {
			writeError(w, statusBadRequest, "page is too large")
			return
		}

		rows, err := a.postgres.Pool.QueryxContext(r.Context(), `select to_jsonb(n)||jsonb_build_object('read',coalesce(s.read,false))`+scope+` order by n.created_date desc,n.id limit $2 offset $3`, userID, size, (page-1)*size)

		if err != nil {
			writeInternalError(w, err)
			return
		}

		defer closer.Close("sql rows", rows)
		items := []json.RawMessage{}

		for rows.Next() {
			var raw json.RawMessage

			if err = rows.Scan(&raw); err != nil {
				writeInternalError(w, err)
				return
			}

			items = append(items, raw)
		}

		if err := rows.Err(); err != nil {
			writeInternalError(w, err)
			return
		}

		writeJSON(w, 200, dto.PageResponse{Items: items, Total: total, Page: page, PageSize: size})
		return
	}

	if r.Method == http.MethodPost && id == "" {
		data, err := decodeMap(r)

		if err != nil {
			writeError(w, statusBadRequest, "invalid JSON")
			return
		}

		title, _ := data["title"].(string)

		if strings.TrimSpace(title) == "" {
			writeError(w, statusValidationError, "title is required")
			return
		}

		item, err := a.postgres.Save(r.Context(), "notifications", "", map[string]any{"title": title, "body": data["body"], "type": data["type"], "href": data["href"], "user_id": userID, "read": false}, true)

		if err != nil {
			writeStoreError(w, err)
			return
		}

		if id, ok := item["id"].(string); ok {
			a.audit(r.Context(), claims, "create", "notifications", id)
		}

		writeJSON(w, 201, item)
		return
	}

	if r.Method != http.MethodPatch && r.Method != http.MethodDelete {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	if _, err := uuid.Parse(id); err != nil {
		writeError(w, statusNotFound, "record not found")
		return
	}

	var exists bool

	if err = a.postgres.Pool.QueryRowxContext(r.Context(), `select exists(select 1`+scope+` and n.id::text=$2)`, userID, id).Scan(&exists); err != nil {
		writeInternalError(w, err)
		return
	}

	if !exists {
		writeError(w, statusNotFound, "record not found")
		return
	}

	read, hidden := false, r.Method == http.MethodDelete

	if !hidden {
		data, err := decodeMap(r)

		if err != nil {
			writeError(w, statusBadRequest, "invalid JSON")
			return
		}

		var ok bool
		read, ok = data["read"].(bool)

		if !ok || len(data) != 1 {
			writeError(w, statusValidationError, "Можно менять только состояние прочтения")
			return
		}
	}

	result, err := a.postgres.Pool.ExecContext(r.Context(), `insert into notification_states(notification_id,user_id,read,hidden) select id,$2,$3,$4 from notifications where id=$1 and (user_id=$2 or user_id is null) on conflict(notification_id,user_id) do update set read=excluded.read,hidden=excluded.hidden`, id, userID, read, hidden)

	if err != nil {
		writeInternalError(w, err)
		return
	}

	count, err := result.RowsAffected()

	if err != nil {
		writeInternalError(w, err)
		return
	}

	if count == 0 {
		writeError(w, statusNotFound, "record not found")
		return
	}

	a.audit(r.Context(), claims, "state", "notifications", id)

	if hidden {
		w.WriteHeader(204)
		return
	}

	writeJSON(w, 200, map[string]any{"id": id, "read": read})
}