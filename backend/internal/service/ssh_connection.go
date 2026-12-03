package service

import (
	"context"
	"net"
	"time"

	"golang.org/x/crypto/ssh"
)

func connectSSH(ctx context.Context, conn net.Conn, address string, config *ssh.ClientConfig, timeout time.Duration) (*ssh.Client, func() bool, error) {
	stop := context.AfterFunc(ctx, func() { closeResource("cancelled ssh connection", conn) })

	if err := conn.SetDeadline(time.Now().Add(timeout)); err != nil {
		stop()
		closeResource("ssh tcp connection", conn)

		return nil, nil, err
	}

	sshConn, channels, requests, err := ssh.NewClientConn(conn, address, config)

	if err != nil {
		stop()
		closeResource("ssh tcp connection", conn)

		return nil, nil, err
	}

	return ssh.NewClient(sshConn, channels, requests), stop, nil
}