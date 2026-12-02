package integrations

import "time"

type HistoryRun struct {
	ExternalID string
	Name       string
	Status     string
	StartedAt  time.Time
	Payload    map[string]any
}