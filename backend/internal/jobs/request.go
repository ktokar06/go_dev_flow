package jobs

type Request struct {
	Kind          string `json:"kind"`
	Integration   string `json:"integration,omitempty"`
	ConfigVersion string `json:"config_version,omitempty"`
}