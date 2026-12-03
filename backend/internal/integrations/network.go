package integrations

import (
	"context"
	"errors"
	"net"
	"net/url"
	"os"
	"strings"
	"time"
)

func ValidateURL(raw string) error {
	parsed, err := url.ParseRequestURI(raw)

	if err != nil || parsed.Hostname() == "" || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.User != nil || parsed.Fragment != "" || parsed.RawQuery != "" || parsed.ForceQuery {
		return errors.New("integration URL must use http or https without credentials or fragment")
	}

	return nil
}

func ValidateCredentialTransport(cfg Config) error {
	if cfg.Username == "" && cfg.Token == "" {
		return nil
	}

	u, err := url.Parse(cfg.BaseURL)

	if err != nil || u.Scheme != "https" {
		return errors.New("интеграции с credentials требуют HTTPS")
	}

	return nil
}

func restrictedAddress(ip net.IP) bool {
	ipv4 := ip.To4()
	sharedNetwork := ipv4 != nil && ipv4[0] == 100 && ipv4[1] >= 64 && ipv4[1] <= 127

	return !ip.IsGlobalUnicast() || ip.IsPrivate() || ip.IsLoopback() || ip.IsLinkLocalUnicast() ||
		sharedNetwork
}

func privateTargetAllowed(address string) bool {
	for _, allowed := range strings.Split(os.Getenv("INTEGRATION_PRIVATE_TARGETS"), ",") {
		if strings.EqualFold(strings.TrimSpace(allowed), address) {
			return true
		}
	}

	return false
}

func dialIntegration(ctx context.Context, network, address string) (net.Conn, error) {
	host, port, err := net.SplitHostPort(address)

	if err != nil {
		return nil, err
	}

	addresses, err := net.DefaultResolver.LookupIPAddr(ctx, host)

	if err != nil {
		return nil, err
	}

	if len(addresses) == 0 {
		return nil, errors.New("integration host has no addresses")
	}

	allowed := privateTargetAllowed(address)

	for _, resolved := range addresses {
		if restrictedAddress(resolved.IP) && !allowed {
			return nil, errors.New("integration address is restricted; configure INTEGRATION_PRIVATE_TARGETS for trusted services")
		}
	}

	dialer := net.Dialer{Timeout: 5 * time.Second}
	var lastError error

	for _, resolved := range addresses {
		conn, err := dialer.DialContext(ctx, network, net.JoinHostPort(resolved.IP.String(), port))

		if err == nil {
			return conn, nil
		}

		lastError = err
	}

	return nil, lastError
}