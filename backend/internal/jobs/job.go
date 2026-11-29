package jobs

import (
	"encoding/json"
	"time"
)

type Job struct {
	ID          string          `db:"id" json:"id"`
	WorkspaceID string          `db:"workspace_id" json:"workspace_id"`
	UserID      string          `db:"user_id" json:"-"`
	Kind        string          `db:"kind" json:"kind"`
	Queue       string          `db:"queue" json:"queue"`
	Payload     json.RawMessage `db:"payload" json:"payload"`
	Status      string          `db:"status" json:"status"`
	Attempts    int             `db:"attempts" json:"attempts"`
	Generation  int             `db:"generation" json:"-"`
	LeaseToken  string          `db:"lease_token" json:"-"`
	Result      json.RawMessage `db:"result" json:"result,omitempty"`
	Progress    json.RawMessage `db:"progress" json:"progress,omitempty"`
	ErrorCode   string          `db:"error_code" json:"error_code,omitempty"`
	CreatedAt   time.Time       `db:"created_at" json:"created_at"`
}