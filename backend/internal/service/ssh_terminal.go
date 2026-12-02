package service

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"strconv"
	"sync"
	"time"

	appconfig "godevflow/backend/internal/config"
	"golang.org/x/crypto/ssh"
	"golang.org/x/crypto/ssh/knownhosts"
)

const (
	sshSetupTimeout = 8 * time.Second
)

type TerminalSession struct {
	closeOnce  sync.Once
	client     *ssh.Client
	session    *ssh.Session
	Stdin      io.WriteCloser
	Stdout     io.Reader
	stopCancel func() bool
}

func (t *TerminalSession) Resize(cols, rows int) error {

	if cols <= 0 || rows <= 0 || cols > 1000 || rows > 1000 {
		return nil
	}

	return t.session.WindowChange(rows, cols)
}

func (t *TerminalSession) Wait() error {

	return t.session.Wait()
}

func (t *TerminalSession) Close() {
	t.closeOnce.Do(func() {
		if t.stopCancel != nil {
			t.stopCancel()
		}
		closeResource("ssh client", t.client)
	})
}

func (s *VirtualMachineService) OpenTerminal(ctx context.Context, id string, cols, rows int) (*TerminalSession, map[string]any, error) {
	vm, err := s.repository.Get(ctx, id)

	if err != nil {
		return nil, nil, ErrVMNotFound
	}
	host, _ := vm["host"].(string)
	username, _ := vm["username"].(string)

	if host == "" || username == "" {
		return nil, vm, ErrVMConfiguration
	}

	if authType, _ := vm["auth_type"].(string); authType != "private_key" {
		return nil, vm, fmt.Errorf("%w: терминал требует auth_type=private_key", ErrVMConfiguration)
	}
	port := 22

	if value, ok := vm["port"].(float64); ok {
		port = int(value)
	}
	cfg, err := appconfig.Load()
	if err != nil {
		return nil, vm, err
	}
	keyData, err := os.ReadFile(cfg.SSHKeyFile)

	if err != nil {
		return nil, vm, fmt.Errorf("%w: SSH-ключ сервера не найден", ErrVMConfiguration)
	}
	signer, err := ssh.ParsePrivateKey(keyData)

	if err != nil {
		return nil, vm, fmt.Errorf("%w: SSH-ключ сервера повреждён", ErrVMConfiguration)
	}
	hostKeys, err := knownhosts.New(cfg.SSHKnownHostsFile)

	if err != nil {
		return nil, vm, fmt.Errorf("%w: known_hosts не настроен", ErrVMConfiguration)
	}
	config := &ssh.ClientConfig{
		User:            username,
		Auth:            []ssh.AuthMethod{ssh.PublicKeys(signer)},
		HostKeyCallback: hostKeys,
		Timeout:         sshSetupTimeout,
	}
	dialer := net.Dialer{Timeout: sshSetupTimeout}
	conn, err := dialer.DialContext(ctx, "tcp", net.JoinHostPort(host, strconv.Itoa(port)))

	if err != nil {
		return nil, vm, fmt.Errorf("не удалось подключиться к %s:%d: %w", host, port, err)
	}
	client, stopCancel, err := connectSSH(ctx, conn, net.JoinHostPort(host, strconv.Itoa(port)), config, sshSetupTimeout)

	if err != nil {
		var keyErr *knownhosts.KeyError

		if errors.As(err, &keyErr) {
			return nil, vm, errors.New("ключ хоста изменился или неизвестен — обновите known_hosts")
		}

		return nil, vm, fmt.Errorf("SSH-авторизация не прошла: %w", err)
	}
	ready := false
	defer func() {
		if !ready {
			stopCancel()
			closeResource("ssh tcp connection", conn)
		}
	}()

	session, err := client.NewSession()

	if err != nil {
		closeResource("ssh client", client)
		return nil, vm, err
	}
	modes := ssh.TerminalModes{ssh.ECHO: 1, ssh.TTY_OP_ISPEED: 38400, ssh.TTY_OP_OSPEED: 38400}

	if cols <= 0 || rows <= 0 || cols > 1000 || rows > 1000 {
		cols, rows = 120, 32
	}

	if err := session.RequestPty("xterm-256color", rows, cols, modes); err != nil {
		closeResource("ssh session", session)
		closeResource("ssh client", client)
		return nil, vm, err
	}
	stdin, err := session.StdinPipe()

	if err != nil {
		closeResource("ssh session", session)
		closeResource("ssh client", client)
		return nil, vm, err
	}
	stdout, err := session.StdoutPipe()

	if err != nil {
		closeResource("ssh session", session)
		closeResource("ssh client", client)
		return nil, vm, err
	}
	session.Stderr = session.Stdout

	if err := session.Shell(); err != nil {
		closeResource("ssh session", session)
		closeResource("ssh client", client)
		return nil, vm, err
	}

	if err := conn.SetDeadline(time.Time{}); err != nil {
		closeResource("ssh client", client)
		return nil, vm, err
	}
	ready = true

	return &TerminalSession{client: client, session: session, Stdin: stdin, Stdout: stdout, stopCancel: stopCancel}, vm, nil
}