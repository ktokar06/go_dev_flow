package jobs

import (
	"math/rand/v2"
	"time"
)

func retryDelay(attempt int) time.Duration {
	delays := [...]time.Duration{5 * time.Second, 30 * time.Second, 2 * time.Minute, 10 * time.Minute}

	if attempt < 1 {
		attempt = 1
	}

	if attempt > len(delays) {
		attempt = len(delays)
	}
	delay := delays[attempt-1]

	return delay + time.Duration(rand.Int64N(int64(delay/5)+1))
}