package service

import (
	"context"
	"fmt"
	"io"
	"sync"
	"time"

	"golang.org/x/crypto/ssh"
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
	return s.openSSHTerminal(ctx, id, cols, rows)
}

func (s *VirtualMachineService) openSSHTerminal(ctx context.Context, id string, cols, rows int) (*TerminalSession, map[string]any, error) {
	vm, err := s.repository.Get(ctx, id)

	if err != nil {
		return nil, nil, ErrVMNotFound
	}

	host, _ := vm["host"].(string)
	username, _ := vm["username"].(string)

	if host == "" || username == "" {
		return nil, vm, ErrVMConfiguration
	}

	client, stopCancel, err := s.dialVMSSH(ctx, id, vm)

	if err != nil {
		return nil, vm, fmt.Errorf("SSH-авторизация не прошла: %w", err)
	}

	ready := false
	defer func() {
		if !ready {
			stopCancel()
			closeResource("ssh client", client)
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

	ready = true

	return &TerminalSession{client: client, session: session, Stdin: stdin, Stdout: stdout, stopCancel: stopCancel}, vm, nil
}