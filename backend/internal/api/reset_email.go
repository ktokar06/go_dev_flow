package api

import (
	"context"
	"crypto/tls"
	"errors"
	"net"
	"net/mail"
	"net/smtp"
	"net/url"
	"os"
	"strings"
	"time"

	"godevflow/backend/internal/closer"
)

const smtpTimeout = 10 * time.Second

func (a *API) sendResetEmail(ctx context.Context, email, token string) error {
	host := os.Getenv("SMTP_HOST")
	from := os.Getenv("SMTP_FROM")

	if host == "" || from == "" {
		return errors.New("password reset SMTP is not configured")
	}

	for _, value := range []string{email, from} {
		address, err := mail.ParseAddress(value)

		if err != nil || address.Address != value || strings.ContainsAny(value, "\r\n") {
			return errors.New("invalid SMTP address")
		}
	}

	publicURL := os.Getenv("APP_PUBLIC_URL")

	if publicURL == "" {
		publicURL = "http://localhost:5174"
	}

	resetURL, err := url.Parse(publicURL)

	if err != nil || resetURL.Host == "" || (resetURL.Scheme != "http" && resetURL.Scheme != "https") || resetURL.User != nil {
		return errors.New("invalid APP_PUBLIC_URL")
	}

	resetURL.Path = strings.TrimRight(resetURL.Path, "/") + "/reset-password"
	resetURL.RawQuery = url.Values{"token": {token}}.Encode()
	resetURL.Fragment = ""
	port := os.Getenv("SMTP_PORT")

	if port == "" {
		port = "587"
	}

	dialer := net.Dialer{Timeout: smtpTimeout}
	conn, err := dialer.DialContext(ctx, "tcp", net.JoinHostPort(host, port))

	if err != nil {
		return err
	}

	defer closer.Close("smtp connection", conn)
	stop := context.AfterFunc(ctx, func() { closer.Close("cancelled smtp connection", conn) })
	defer stop()

	if err := conn.SetDeadline(time.Now().Add(smtpTimeout)); err != nil {
		return err
	}

	client, err := smtp.NewClient(conn, host)

	if err != nil {
		return err
	}

	defer closer.Close("smtp client", client)

	if err := client.StartTLS(&tls.Config{ServerName: host, MinVersion: tls.VersionTLS12}); err != nil {
		return err
	}

	if user := os.Getenv("SMTP_USER"); user != "" {
		if err := client.Auth(smtp.PlainAuth("", user, os.Getenv("SMTP_PASSWORD"), host)); err != nil {
			return err
		}
	}

	if err := client.Mail(from); err != nil {
		return err
	}

	if err := client.Rcpt(email); err != nil {
		return err
	}

	writer, err := client.Data()

	if err != nil {
		return err
	}

	body := "To: " + email + "\r\nFrom: " + from + "\r\nSubject: GoDevFlow password reset\r\n\r\nReset: " + resetURL.String() + "\r\n"

	if _, err := writer.Write([]byte(body)); err != nil {
		closer.Close("smtp data", writer)
		return err
	}

	if err := writer.Close(); err != nil {
		return err
	}

	return client.Quit()
}