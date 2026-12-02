package jobs

import (
	"errors"
	"time"
)

const (
	MaxAttempts   = 5
	MaxActiveJobs = 10000
	MaxUserJobs   = 100
	LeaseDuration = 5 * time.Minute
	LightTimeout  = 30 * time.Second
	HeavyTimeout  = 2 * time.Minute
	Exchange      = "gdf.jobs"
	QueuePrefix   = "gdf.jobs."
	jobColumns    = "id,workspace_id,user_id,kind,queue,payload,status,attempts,generation,coalesce(lease_token::text,'') as lease_token,coalesce(result,'null'::jsonb) as result,progress,error_code,created_at"
)

var (
	ErrCapacity = errors.New("job capacity exceeded")
	ErrConflict = errors.New("idempotency key already used with different payload")
	ErrInvalid  = errors.New("invalid job request")
)