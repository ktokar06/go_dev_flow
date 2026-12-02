package config

type Config struct {
	Host                     string
	SSHKeyFile               string
	SSHKnownHostsFile        string
	Port                     string
	DatabaseURL              string
	RuntimeDatabaseURL       string
	IntegrationSecretKey     string
	IntegrationSecretKeyFile string
	IntegrationActiveKey     string
	IntegrationKeyring       string
	IntegrationKeyringFile   string
	JWTSecret                string
	CORSOrigin               string
	LogLevel                 string
	LogFile                  string
	FrontendLogLevel         string
	FrontendLogFile          string
	Environment              string
	ConfigFile               string
}