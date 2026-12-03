package service

import (
	"errors"
	"net/url"
	"os"
)

var ErrInfrastructureUnavailable = errors.New("VM недоступны: не настроены изолированные ресурсы и credentials рабочего пространства")

func InfrastructureAvailable() bool {
	return true
}

func QEMUAvailable() bool {
	endpoint, err := url.Parse(os.Getenv("QEMU_CONTROL_URL"))
	return err == nil && (endpoint.Scheme == "http" || endpoint.Scheme == "https") && endpoint.Host != "" && len(os.Getenv("QEMU_CONTROL_TOKEN")) >= 32
}