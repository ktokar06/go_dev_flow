package limits

import (
	"context"
	"crypto/sha256"
	"errors"
	"sync"
	"time"
)

type Limiter interface {
	Allow(context.Context, string, string, int, time.Duration) (bool, error)
}

var ErrCapacity = errors.New("rate limiter capacity reached")

type localEntry struct {
	expires time.Time
	count   int
}

type Local struct {
	mu        sync.Mutex
	entries   map[[32]byte]localEntry
	capacity  int
	nextSweep time.Time
	now       func() time.Time
}

func NewLocal(capacity int) *Local {
	return &Local{entries: make(map[[32]byte]localEntry), capacity: capacity, now: time.Now}
}

func (l *Local) Allow(ctx context.Context, namespace, value string, limit int, window time.Duration) (bool, error) {
	if err := ctx.Err(); err != nil {
		return false, err
	}

	key := sha256.Sum256([]byte(namespace + "\x00" + value))
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()

	if !now.Before(l.nextSweep) {
		for key, entry := range l.entries {
			if !now.Before(entry.expires) {
				delete(l.entries, key)
			}
		}

		l.nextSweep = now.Add(time.Minute)
	}

	entry, exists := l.entries[key]

	if !exists && len(l.entries) >= l.capacity {
		return false, ErrCapacity
	}

	if !exists || !now.Before(entry.expires) {
		entry = localEntry{expires: now.Add(window)}
	}

	if entry.count >= limit {
		return false, nil
	}

	entry.count++
	l.entries[key] = entry
	return true, nil
}