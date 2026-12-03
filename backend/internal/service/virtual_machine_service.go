package service

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"godevflow/backend/internal/dto"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"strings"
	"time"
)

type CommandRunner interface {
	Run(ctx context.Context, name string, args ...string) ([]byte, error)
}

type SSHCommandRunner struct{}

type limitedOutput struct{ data []byte }

func (b *limitedOutput) Write(p []byte) (int, error) {
	n := len(p)

	if remaining := 64*1024 - len(b.data); remaining > 0 {
		if len(p) > remaining {
			p = p[:remaining]
		}

		b.data = append(b.data, p...)
	}

	return n, nil
}

func (SSHCommandRunner) Run(ctx context.Context, name string, args ...string) ([]byte, error) {
	cmd := exec.CommandContext(ctx, name, args...)
	output := &limitedOutput{}
	cmd.Stdout, cmd.Stderr = output, output
	cmd.WaitDelay = time.Second
	err := cmd.Run()

	return output.data, err
}

type VMRepository interface {
	Get(context.Context, string) (map[string]any, error)

	UpdateStatus(context.Context, string, string, string, any) error
}

type VirtualMachineService struct {
	repository VMRepository
	runner     CommandRunner
	client     *http.Client
}

func NewVirtualMachineService(repo VMRepository, runner CommandRunner) *VirtualMachineService {

	return &VirtualMachineService{
		repository: repo,
		runner:     runner,
		client: &http.Client{
			Timeout:       15 * time.Second,
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		},
	}
}

var ErrVMNotFound = errors.New("VM не найдена")

var ErrVMConfiguration = errors.New("проверьте настройки VM")

func (s *VirtualMachineService) Execute(ctx context.Context, id, action, input string) (dto.VirtualMachineActionResponse, error) {
	vm, err := s.repository.Get(ctx, id)

	if err != nil {
		return dto.VirtualMachineActionResponse{}, ErrVMNotFound
	}

	host, _ := vm["host"].(string)

	if host == "vm-qemu" && (action == "start" || action == "stop" || action == "restart" || action == "health") {
		return s.executeQemu(ctx, id, vm, action)
	}

	if host == "vm-qemu" {
		return dto.VirtualMachineActionResponse{}, ErrVMConfiguration
	}
	username, _ := vm["username"].(string)
	authType, _ := vm["auth_type"].(string)
	return s.executeSSH(ctx, id, action, input, vm, host, username, authType)
}

func (s *VirtualMachineService) executeSSH(ctx context.Context, id, action, input string, vm map[string]any, host, username, authType string) (dto.VirtualMachineActionResponse, error) {

	if host == "" || username == "" || (authType != "password" && authType != "private_key") {
		return dto.VirtualMachineActionResponse{}, ErrVMConfiguration
	}

	var command string

	switch action {
	case "connect":
		command = "printf 'SSH connected\\n'; whoami; hostname; uname -s"
	case "exec":
		command = strings.TrimSpace(input)

		if strings.HasPrefix(command, "ssh-ed25519 ") || strings.HasPrefix(command, "ssh-rsa ") {
			return dto.VirtualMachineActionResponse{}, fmt.Errorf("это публичный SSH-ключ, а не команда. Ключ уже настроен на сервере; введите команду, например: uname -a")
		}
	case "start":
		command, _ = vm["startup_command"].(string)
	case "stop", "restart", "health":
		command, _ = vm[action+"_command"].(string)
	default:
		return dto.VirtualMachineActionResponse{}, ErrVMConfiguration
	}

	if command == "" {
		return dto.VirtualMachineActionResponse{}, fmt.Errorf("%w: команда %s не задана", ErrVMConfiguration, action)
	}

	commandContext, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	client, stop, err := s.dialVMSSH(commandContext, id, vm)
	if err != nil {
		return dto.VirtualMachineActionResponse{}, err
	}
	defer stop()
	defer client.Close()
	session, err := client.NewSession()
	if err != nil {
		return dto.VirtualMachineActionResponse{}, err
	}
	defer session.Close()
	output := &limitedOutput{}
	session.Stdout, session.Stderr = output, output
	runErr := session.Run(command)
	text := strings.TrimSpace(string(output.data))
	status, _ := vm["status"].(string)

	if status == "" {
		status = "unknown"
	}

	lastError := ""

	if runErr != nil {
		lastError = text

		if lastError == "" {
			lastError = runErr.Error()
		}

		if commandContext.Err() != nil {
			lastError = "SSH: превышен лимит выполнения 30 секунд. " + lastError
		}

		status = "failed"
	} else {
		switch action {
		case "start", "restart", "health":
			status = "running"
		case "stop":
			status = "stopped"
		case "connect":
			status = "unknown"
		}
	}

	result := dto.VirtualMachineActionResponse{Status: status, Output: text, Message: lastError}

	if err := s.repository.UpdateStatus(ctx, id, status, lastError, time.Now()); err != nil {
		return result, fmt.Errorf("SSH завершён, но результат не сохранён: %w", err)
	}

	if runErr != nil {
		return result, errors.New(lastError)
	}

	return result, nil
}

func (s *VirtualMachineService) executeQemu(ctx context.Context, id string, vm map[string]any, action string) (dto.VirtualMachineActionResponse, error) {
	controlURL := os.Getenv("QEMU_CONTROL_URL")

	if controlURL == "" {
		controlURL = "http://vm-qemu:6090"
	}

	controlToken := os.Getenv("QEMU_CONTROL_TOKEN")

	if controlToken == "" {
		return dto.VirtualMachineActionResponse{}, errors.New("QEMU control token is not configured")
	}

	if action == "health" {
		query := url.Values{"vm_id": {id}, "workspace_id": {fmt.Sprint(vm["workspace_id"])}}
		request, err := http.NewRequestWithContext(ctx, http.MethodGet, controlURL+"/status?"+query.Encode(), nil)

		if err != nil {
			return dto.VirtualMachineActionResponse{}, err
		}

		request.Header.Set("Authorization", "Bearer "+controlToken)
		response, err := s.client.Do(request)

		if err != nil {
			return dto.VirtualMachineActionResponse{}, fmt.Errorf("QEMU недоступен: %w", err)
		}

		defer closeBody(response)

		if response.StatusCode != http.StatusOK {
			return dto.VirtualMachineActionResponse{}, fmt.Errorf("QEMU вернул HTTP %d", response.StatusCode)
		}

		body, err := io.ReadAll(io.LimitReader(response.Body, qemuResponseLimit+1))

		if err != nil || len(body) > qemuResponseLimit {
			return dto.VirtualMachineActionResponse{}, errors.New("недопустимый размер ответа QEMU")
		}

		var result qemuStatus

		if err := json.Unmarshal(body, &result); err != nil {
			return dto.VirtualMachineActionResponse{}, fmt.Errorf("не удалось прочитать состояние QEMU: %w", err)
		}

		if result.Running == nil {
			return dto.VirtualMachineActionResponse{}, errors.New("ответ QEMU не содержит running")
		}

		status := "stopped"

		if *result.Running {
			status = "running"
		}

		if err := s.repository.UpdateStatus(ctx, id, status, "", time.Now()); err != nil {
			return dto.VirtualMachineActionResponse{}, fmt.Errorf("состояние QEMU не сохранено: %w", err)
		}

		return dto.VirtualMachineActionResponse{Status: status, Output: "QEMU работает: " + fmt.Sprint(*result.Running)}, nil
	}

	payload := map[string]any{"action": action, "vm_id": id, "workspace_id": vm["workspace_id"], "config": map[string]any{"cpu_cores": vm["cpu_cores"], "memory_mb": vm["memory_mb"], "disk_gb": vm["disk_gb"], "iso_url": vm["iso_url"], "display": vm["display"], "acceleration": vm["acceleration"], "boot_from": vm["boot_from"]}}
	body, err := json.Marshal(payload)

	if err != nil {
		return dto.VirtualMachineActionResponse{}, err
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodPost, controlURL+"/control", bytes.NewReader(body))

	if err != nil {
		return dto.VirtualMachineActionResponse{}, err
	}

	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Authorization", "Bearer "+controlToken)
	response, err := s.client.Do(request)

	if err != nil {
		return dto.VirtualMachineActionResponse{}, fmt.Errorf("QEMU недоступен: %w", err)
	}

	defer closeBody(response)

	responseBody, err := io.ReadAll(io.LimitReader(response.Body, qemuResponseLimit+1))

	if err != nil || len(responseBody) > qemuResponseLimit {
		return dto.VirtualMachineActionResponse{}, errors.New("недопустимый размер ответа QEMU")
	}

	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		var failure struct {
			Error string `json:"error"`
		}
		_ = json.Unmarshal(responseBody, &failure)
		return dto.VirtualMachineActionResponse{}, fmt.Errorf("QEMU вернул HTTP %d: %s", response.StatusCode, failure.Error)
	}

	var result qemuStatus

	if err := json.Unmarshal(responseBody, &result); err != nil || result.Running == nil {
		return dto.VirtualMachineActionResponse{}, errors.New("QEMU не подтвердил состояние машины")
	}

	if *result.Running != (action != "stop") {
		return dto.VirtualMachineActionResponse{}, errors.New("QEMU не достиг запрошенного состояния")
	}

	status := "running"

	if action == "stop" {
		status = "stopped"
	}

	if err := s.repository.UpdateStatus(ctx, id, status, "", time.Now()); err != nil {
		return dto.VirtualMachineActionResponse{}, fmt.Errorf("состояние QEMU не сохранено: %w", err)
	}

	return dto.VirtualMachineActionResponse{Status: status, Output: "QEMU: " + action}, nil
}