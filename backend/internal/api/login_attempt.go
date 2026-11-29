package api

import "time"

type loginAttempt struct {
	failures int
	started  time.Time
}