package service

import (
	"context"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"net"
	"strconv"
	"strings"
	"time"

	"golang.org/x/crypto/ssh"
)

type sshCredentialRepository interface {
	SSHCredentials(context.Context, string) (string, string, string, error)
}

func ValidateSSHCredentials(authType, secret, fingerprint string) error {
	decoded, err := base64.RawStdEncoding.DecodeString(strings.TrimPrefix(fingerprint, "SHA256:"))

	if !strings.HasPrefix(fingerprint, "SHA256:") || err != nil || len(decoded) != 32 {
		return fmt.Errorf("укажите SHA256 fingerprint ключа SSH-сервера")
	}

	if len(secret) == 0 || len(secret) > 16384 {
		return fmt.Errorf("укажите пароль или приватный ключ до 16384 байт")
	}

	switch authType {
	case "password":
		return nil
	case "private_key":
		if _, err := ssh.ParsePrivateKey([]byte(secret)); err != nil {
			return fmt.Errorf("нужен приватный SSH-ключ без passphrase")
		}
		return nil
	default:
		return fmt.Errorf("выберите пароль или приватный ключ")
	}
}

func (s *VirtualMachineService) dialVMSSH(ctx context.Context, id string, vm map[string]any) (*ssh.Client, func() bool, error) {
	repository, ok := s.repository.(sshCredentialRepository)

	if !ok {
		return nil, nil, ErrVMConfiguration
	}

	authType, secret, fingerprint, err := repository.SSHCredentials(ctx, id)

	if err != nil {
		return nil, nil, fmt.Errorf("%w: сохраните SSH-реквизиты этой VM", ErrVMConfiguration)
	}

	if err := ValidateSSHCredentials(authType, secret, fingerprint); err != nil {
		return nil, nil, fmt.Errorf("%w: %v", ErrVMConfiguration, err)
	}

	auth := ssh.Password(secret)

	if authType == "private_key" {
		signer, _ := ssh.ParsePrivateKey([]byte(secret))
		auth = ssh.PublicKeys(signer)
	}

	host, _ := vm["host"].(string)
	username, _ := vm["username"].(string)
	port, err := strconv.Atoi(fmt.Sprint(vm["port"]))

	if host == "" || host == "vm-qemu" || username == "" || err != nil || port < 1 || port > 65535 {
		return nil, nil, ErrVMConfiguration
	}

	config := &ssh.ClientConfig{
		User: username, Auth: []ssh.AuthMethod{auth}, Timeout: sshSetupTimeout,
		HostKeyCallback: func(_ string, _ net.Addr, key ssh.PublicKey) error {
			if subtle.ConstantTimeCompare([]byte(ssh.FingerprintSHA256(key)), []byte(fingerprint)) != 1 {
				return fmt.Errorf("ключ SSH-сервера не совпадает с сохранённым fingerprint")
			}
			return nil
		},
	}
	address := net.JoinHostPort(host, strconv.Itoa(port))
	dialer := net.Dialer{Timeout: sshSetupTimeout}
	conn, err := dialer.DialContext(ctx, "tcp", address)

	if err != nil {
		return nil, nil, fmt.Errorf("SSH-сервер недоступен: %w", err)
	}

	client, stop, err := connectSSH(ctx, conn, address, config, sshSetupTimeout)

	if err != nil {
		return nil, nil, fmt.Errorf("SSH: %w", err)
	}

	if err := conn.SetDeadline(time.Time{}); err != nil {
		stop()
		client.Close()
		return nil, nil, err
	}

	return client, stop, nil
}