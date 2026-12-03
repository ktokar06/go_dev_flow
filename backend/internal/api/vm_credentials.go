package api

import (
	"net/http"
	"strings"

	"github.com/google/uuid"
	"godevflow/backend/internal/service"
)

func (a *API) vmCredentials(w http.ResponseWriter, r *http.Request) {
	if !a.vmAuthorized(w, r) {
		return
	}

	id := strings.TrimSuffix(strings.TrimPrefix(r.URL.Path, "/virtual-machines/"), "/credentials")

	if _, err := uuid.Parse(id); err != nil {
		writeError(w, 400, "invalid VM")
		return
	}

	vm, err := a.postgres.Get(r.Context(), "virtual-machines", id)

	if err != nil || vm["host"] == "vm-qemu" {
		writeError(w, 404, "SSH VM not found")
		return
	}

	if r.Method != http.MethodPut {
		writeError(w, 405, "use PUT")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 32768)
	var input struct {
		AuthType    string `json:"auth_type"`
		Secret      string `json:"secret"`
		Fingerprint string `json:"host_fingerprint"`
	}

	if err := decodeJSON(w, r, &input); err != nil {
		writeError(w, 400, "invalid credentials")
		return
	}

	if err := service.ValidateSSHCredentials(input.AuthType, input.Secret, input.Fingerprint); err != nil {
		writeError(w, 422, err.Error())
		return
	}

	if err := a.postgres.SaveVMCredentials(r.Context(), id, input.AuthType, input.Secret, input.Fingerprint); err != nil {
		writeInternalError(w, err)
		return
	}

	writeJSON(w, 200, map[string]bool{"configured": true})
}