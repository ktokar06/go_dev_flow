package config

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"godevflow/backend/internal/secrets"
)

func integrationSecretSource(properties map[string]string, key string) (string, string) {
	if path := strings.TrimSpace(os.Getenv(key + "_FILE")); path != "" {
		return "", path
	}

	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value, ""
	}

	if path := strings.TrimSpace(properties[key+"_FILE"]); path != "" {
		return "", path
	}

	return strings.TrimSpace(properties[key]), ""
}

func (c Config) IntegrationCipher() (*secrets.Cipher, error) {
	legacy, err := c.integrationSecret(c.IntegrationSecretKey, c.IntegrationSecretKeyFile, "INTEGRATION_SECRET_KEY_FILE")

	if err != nil {
		return nil, err
	}

	keyring, err := c.integrationSecret(c.IntegrationKeyring, c.IntegrationKeyringFile, "INTEGRATION_KEYRING_FILE")

	if err != nil {
		return nil, err
	}

	return secrets.NewKeyring(legacy, c.IntegrationActiveKey, keyring)
}

func (c Config) integrationSecret(value, path, setting string) (string, error) {
	if path == "" {
		return value, nil
	}

	if !filepath.IsAbs(path) {
		path = filepath.Join(filepath.Dir(c.ConfigFile), path)
	}

	data, err := os.ReadFile(path)

	if err != nil {
		return "", fmt.Errorf("read %s: %w", setting, err)
	}

	value = strings.TrimSpace(string(data))

	if value == "" {
		return "", fmt.Errorf("%s is empty", setting)
	}

	return value, nil
}