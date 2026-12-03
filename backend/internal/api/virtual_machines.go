package api

import (
	"errors"
	"fmt"
	"net"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"godevflow/backend/internal/service"
)

func (a *API) vmAuthorized(w http.ResponseWriter, r *http.Request) bool {
	claims, err := a.claims(r)

	if err != nil {
		writeError(w, statusUnauthorized, "unauthorized")
		return false
	}

	role := claimString(claims, "role")

	if !a.policy.Allows(role, "virtual-machines.manage") {
		writeError(w, statusForbidden, "forbidden")
		return false
	}

	return true
}

func (a *API) virtualMachineAction(w http.ResponseWriter, r *http.Request) {
	if strings.HasSuffix(r.URL.Path, "/credentials") {
		a.vmCredentials(w, r)
		return
	}
	if r.Method == http.MethodGet && strings.HasSuffix(r.URL.Path, "/console") {
		a.virtualMachineConsole(w, r)
		return
	}

	if r.Method == http.MethodGet && strings.HasSuffix(strings.TrimRight(r.URL.Path, "/"), "/terminal") {
		a.virtualMachineTerminal(w, r)
		return
	}

	if !a.vmAuthorized(w, r) {
		return
	}

	parts := strings.Split(strings.Trim(strings.TrimPrefix(r.URL.Path, "/virtual-machines/"), "/"), "/")

	if len(parts) != 2 {
		writeError(w, statusBadRequest, "machine id and action are required")
		return
	}

	if _, err := uuid.Parse(parts[0]); err != nil {
		writeError(w, statusBadRequest, "invalid machine id")
		return
	}

	if r.Method != http.MethodPost {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	switch parts[1] {
	case "connect", "exec", "start", "stop", "restart", "health":
	default:
		writeError(w, statusNotFound, "unknown action")
		return
	}

	var command string

	if parts[1] == "exec" {
		r.Body = http.MaxBytesReader(w, r.Body, 8192)
		data, err := decodeMap(r)

		if err != nil {
			writeError(w, statusBadRequest, "invalid JSON")
			return
		}

		command, _ = data["command"].(string)

		if strings.TrimSpace(command) == "" || len(command) > 4096 {
			writeValidationError(w, map[string]string{"command": "Введите команду до 4096 символов"})
			return
		}
	}

	result, err := a.vmService.Execute(r.Context(), parts[0], parts[1], command)

	if err != nil {
		status := http.StatusBadGateway

		if errors.Is(err, service.ErrVMNotFound) {
			status = statusNotFound
		}

		if errors.Is(err, service.ErrVMConfiguration) {
			status = statusValidationError
		}

		writeError(w, status, err.Error())
		return
	}

	writeJSON(w, 200, result)
}

var vmHost = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9.-]*$`)

var vmUser = regexp.MustCompile(`^[a-zA-Z_][a-zA-Z0-9_.-]*[$]?$`)

var vmResourceLimits = map[string][2]float64{
	"cpu_cores": {1, 64},
	"memory_mb": {256, 262144},
	"disk_gb":   {1, 4096},
}

var vmChoices = map[string]map[string]bool{
	"display":      {"std": true, "virtio": true, "cirrus": true, "qxl": true},
	"network":      {"nat": true, "none": true},
	"acceleration": {"tcg": true, "kvm": true},
	"boot_from":    {"iso": true, "disk": true},
}

func validateVM(data map[string]any) map[string]string {
	fields := map[string]string{}

	for _, key := range []string{"name", "host", "username"} {
		value, _ := data[key].(string)
		value = strings.TrimSpace(value)
		data[key] = value

		if value == "" || len(value) > 253 {
			fields[key] = "Обязательное поле, до 253 символов"
		}
	}

	host, _ := data["host"].(string)
	username, _ := data["username"].(string)

	if host == "vm-qemu" {
		for key, maximum := range map[string]float64{"cpu_cores": 4, "memory_mb": 4096, "disk_gb": 32} {
			if value, ok := data[key].(float64); ok && value > maximum {
				fields[key] = fmt.Sprintf("Лимит контроллера: %.0f", maximum)
			}
		}

		for key, expected := range map[string]string{"acceleration": "tcg", "network": "none", "display": "std"} {
			if value, exists := data[key]; exists && value != nil && value != expected {
				fields[key] = "Контроллер поддерживает: " + expected
			}
		}

		if value, _ := data["iso_url"].(string); value != "" {
			fields["iso_url"] = "Используется ISO, подключённый администратором контроллера"
		}
	}

	if !vmHost.MatchString(host) && net.ParseIP(host) == nil {
		fields["host"] = "Укажите IP или имя хоста без протокола и порта"
	}

	if strings.HasPrefix(host, "-") || strings.HasPrefix(username, "-") {
		fields["host"] = "Недопустимое значение"
	}

	if !vmUser.MatchString(username) {
		fields["username"] = "Некорректное SSH-имя пользователя"
	}

	port, ok := data["port"].(float64)

	if !ok || port < 1 || port > 65535 || port != float64(int(port)) {
		fields["port"] = "Порт: целое число от 1 до 65535"
	}

	if data["auth_type"] != "password" && data["auth_type"] != "private_key" {
		fields["auth_type"] = "Выберите пароль или отдельный SSH-ключ"
	}

	if data["environment"] != "development" && data["environment"] != "staging" && data["environment"] != "production" {
		fields["environment"] = "Выберите окружение"
	}

	for key, limits := range vmResourceLimits {
		value, exists := data[key]

		if !exists || value == nil {
			continue
		}

		number, ok := value.(float64)

		if !ok || number != float64(int(number)) || number < limits[0] || number > limits[1] {
			fields[key] = fmt.Sprintf("Целое число от %.0f до %.0f", limits[0], limits[1])
		}
	}

	for key, allowed := range vmChoices {
		value, exists := data[key]

		if !exists || value == nil {
			continue
		}

		text, _ := value.(string)

		if !allowed[text] {
			fields[key] = "Недопустимое значение"
		}
	}

	if value, exists := data["os_image"]; exists && value != nil {

		if text, ok := value.(string); !ok || len(text) > 255 {
			fields["os_image"] = "Строка до 255 символов"
		}
	}

	for _, key := range []string{"iso_url", "desktop_url"} {
		value, exists := data[key]

		if !exists || value == nil {
			continue
		}

		text, ok := value.(string)

		if !ok || len(text) > 2048 {
			fields[key] = "Ссылка до 2048 символов"
			continue
		}

		if text != "" && validateIntegrationURL(text) != nil {
			fields[key] = "Укажите http или https адрес"
		}
	}

	for _, key := range []string{"startup_command", "stop_command", "restart_command", "health_command"} {

		if value, exists := data[key]; exists && value != nil {
			text, ok := value.(string)

			if !ok || len(text) > 4096 {
				fields[key] = "Команда должна быть строкой до 4096 символов"
			}
		}
	}

	return fields
}

func (a *API) virtualMachines(w http.ResponseWriter, r *http.Request) {

	if !a.vmAuthorized(w, r) {
		return
	}

	id := strings.Trim(strings.TrimPrefix(r.URL.Path, "/virtual-machines"), "/")

	if r.Method == http.MethodDelete && id != "" {
		vm, err := a.postgres.Get(r.Context(), "virtual-machines", id)
		if err != nil {
			writeStoreError(w, err)
			return
		}
		if vm["host"] == "vm-qemu" {
			if _, err := a.vmService.Execute(r.Context(), id, "stop", ""); err != nil {
				status := http.StatusBadGateway

				if errors.Is(err, service.ErrVMNotFound) {
					status = statusNotFound
				}

				writeError(w, status, err.Error())
				return
			}
		}
	}

	if r.Method == http.MethodGet || r.Method == http.MethodDelete {
		a.entity(w, r)
		return
	}

	if r.Method != http.MethodPost && r.Method != http.MethodPatch {
		writeError(w, statusMethodNotAllowed, "method not allowed")
		return
	}

	create := r.Method == http.MethodPost

	if create && id != "" {
		writeError(w, statusBadRequest, "use collection URL to create VM")
		return
	}

	if !create {

		if _, err := uuid.Parse(id); err != nil {
			writeError(w, statusBadRequest, "invalid machine id")
			return
		}
	}

	r.Body = http.MaxBytesReader(w, r.Body, 32768)
	input, err := decodeMap(r)

	if err != nil {
		writeError(w, statusBadRequest, "invalid JSON")
		return
	}

	data := map[string]any{"port": float64(22), "auth_type": "private_key", "environment": "staging", "network": "none", "acceleration": "tcg", "display": "std"}

	if !create {
		data, err = a.postgres.Get(r.Context(), "virtual-machines", id)

		if err != nil {
			writeError(w, statusNotFound, "VM не найдена")
			return
		}
	}

	allowed := []string{"name", "host", "port", "username", "auth_type", "environment", "startup_command", "stop_command", "restart_command", "health_command", "desktop_url", "cpu_cores", "memory_mb", "disk_gb", "os_image", "iso_url", "display", "network", "acceleration", "boot_from"}

	for _, key := range allowed {
		if value, ok := input[key]; ok {
			data[key] = value
		}
	}

	if fields := validateVM(data); len(fields) > 0 {
		writeValidationError(w, fields)
		return
	}

	clean := map[string]any{"status": "unknown", "last_error": nil, "last_checked_at": nil, "updated_date": time.Now()}

	for _, key := range allowed {
		if value, ok := data[key]; ok {
			clean[key] = value
		}
	}

	item, err := a.postgres.Save(r.Context(), "virtual-machines", id, clean, create)

	if err != nil {
		writeError(w, statusInternalServerError, "Не удалось сохранить VM")
		return
	}

	status := 200

	if create {
		status = 201
	}

	writeJSON(w, status, item)
}