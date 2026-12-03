package config

import (
	"bufio"
	"errors"
	"fmt"
	"godevflow/backend/internal/closer"
	"os"
	"strings"
)

const defaultConfigPath = "config/config.properties"

var errConfigFileNotFound = errors.New("configuration file not found")

func loadProperties(path string) (map[string]string, error) {
	file, err := os.Open(path)

	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return map[string]string{}, errConfigFileNotFound
		}

		return nil, fmt.Errorf("open config file: %w", err)
	}

	defer closer.Close("file", file)
	values := make(map[string]string)
	scanner := bufio.NewScanner(file)
	lineNumber := 0

	for scanner.Scan() {
		lineNumber++
		line := strings.TrimSpace(scanner.Text())

		if line == "" || strings.HasPrefix(line, "#") || strings.HasPrefix(line, ";") {
			continue
		}

		parts := strings.SplitN(line, "=", 2)

		if len(parts) != 2 || strings.TrimSpace(parts[0]) == "" {
			return nil, fmt.Errorf("invalid config at line %d", lineNumber)
		}

		values[strings.TrimSpace(parts[0])] = strings.TrimSpace(parts[1])
	}

	if err := scanner.Err(); err != nil {
		return nil, fmt.Errorf("read config file: %w", err)
	}

	return values, nil
}

func property(values map[string]string, key, fallback string) string {

	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}

	if value := strings.TrimSpace(values[key]); value != "" {
		return value
	}

	return fallback
}