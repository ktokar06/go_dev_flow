package config

import (
	"errors"
	"fmt"
	"net/url"
	"os"
	"strings"
)

func Load() (Config, error) {
	configFile := value("CONFIG_FILE", defaultConfigPath)
	properties, err := loadProperties(configFile)

	if err != nil && (!errors.Is(err, errConfigFileNotFound) || os.Getenv("CONFIG_FILE") != "") {
		return Config{}, fmt.Errorf("load configuration: %w", err)
	}

	secretKey, secretKeyFile := integrationSecretSource(properties, "INTEGRATION_SECRET_KEY")
	keyring, keyringFile := integrationSecretSource(properties, "INTEGRATION_KEYRING")

	return Config{
		Host:                     property(properties, "HOST", ""),
		SSHKeyFile:               property(properties, "SSH_KEY_FILE", "/home/app/.ssh/id_ed25519"),
		SSHKnownHostsFile:        property(properties, "SSH_KNOWN_HOSTS_FILE", "/home/app/.ssh/known_hosts"),
		Port:                     property(properties, "PORT", "8080"),
		DatabaseURL:              property(properties, "DATABASE_URL", "postgres://godevflow:godevflow@localhost:5432/godevflow?sslmode=disable"),
		RuntimeDatabaseURL:       property(properties, "RUNTIME_DATABASE_URL", ""),
		IntegrationSecretKey:     secretKey,
		IntegrationSecretKeyFile: secretKeyFile,
		IntegrationActiveKey:     property(properties, "INTEGRATION_ACTIVE_KEY", ""),
		IntegrationKeyring:       keyring,
		IntegrationKeyringFile:   keyringFile,
		JWTSecret:                property(properties, "JWT_SECRET", ""),
		CORSOrigin:               property(properties, "CORS_ORIGIN", "http://localhost:5174"),
		LogLevel:                 property(properties, "LOG_LEVEL", "info"),
		LogFile:                  property(properties, "LOG_FILE", "./logs/api.log"),
		FrontendLogLevel:         property(properties, "FRONTEND_LOG_LEVEL", "info"),
		FrontendLogFile:          property(properties, "FRONTEND_LOG_FILE", "./logs/frontend.log"),
		Environment:              property(properties, "APP_ENV", "development"),
		ConfigFile:               configFile,
	}, nil
}

func (c Config) Validate() error {
	if c.Environment != "production" && c.Environment != "development" && c.Environment != "test" {
		return fmt.Errorf("APP_ENV must be production, development or test")
	}

	if len(c.JWTSecret) < 32 || strings.Contains(strings.ToLower(c.JWTSecret), "change-me") {
		return fmt.Errorf("JWT_SECRET must be configured with at least 32 random bytes")
	}

	if c.DatabaseURL == "" {
		return fmt.Errorf("DATABASE_URL must be configured")
	}

	origin, err := url.Parse(c.CORSOrigin)

	if err != nil || origin.Hostname() == "" || (origin.Scheme != "http" && origin.Scheme != "https") || origin.User != nil || origin.Path != "" || origin.RawQuery != "" || origin.Fragment != "" || origin.ForceQuery {
		return fmt.Errorf("CORS_ORIGIN must be a single http or https origin without path")
	}

	if c.Environment == "production" && origin.Scheme != "https" {
		return fmt.Errorf("CORS_ORIGIN must use https in production")
	}

	return nil
}

func value(key, fallback string) string {

	if result := os.Getenv(key); result != "" {
		return result
	}

	return fallback
}