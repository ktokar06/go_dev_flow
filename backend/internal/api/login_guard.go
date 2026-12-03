package api

import (
	"strings"
	"sync"
	"time"
)

const (
	loginMaxFailures = 5
	loginLockWindow  = 15 * time.Minute
	loginGuardLimit  = 10000
)

const dummyPasswordHash = "$2a$10$lPJYg2gggBMq7zAEi7493epY8m0amnTAhwxSlhi6R2Unpm.JLhkGK"

type LoginGuard struct {
	mu       sync.Mutex
	attempts map[string]loginAttempt
}

func NewLoginGuard() *LoginGuard {
	return &LoginGuard{attempts: make(map[string]loginAttempt)}
}

func (g *LoginGuard) Blocked(email string) bool {
	g.mu.Lock()
	defer g.mu.Unlock()

	attempt, ok := g.attempts[normalizeLogin(email)]

	if !ok {
		return false
	}

	if time.Since(attempt.started) >= loginLockWindow {
		delete(g.attempts, normalizeLogin(email))
		return false
	}

	return attempt.failures >= loginMaxFailures
}

func (g *LoginGuard) Fail(email string) {
	g.mu.Lock()
	defer g.mu.Unlock()

	key := normalizeLogin(email)
	attempt, exists := g.attempts[key]

	if !exists && len(g.attempts) >= loginGuardLimit {
		g.cleanup()

		if len(g.attempts) >= loginGuardLimit {
			return
		}
	}

	if attempt.started.IsZero() || time.Since(attempt.started) >= loginLockWindow {
		attempt = loginAttempt{started: time.Now()}
	}

	attempt.failures++
	g.attempts[key] = attempt
}

func (g *LoginGuard) Reset(email string) {
	g.mu.Lock()
	defer g.mu.Unlock()

	delete(g.attempts, normalizeLogin(email))
}

func (g *LoginGuard) cleanup() {
	for key, attempt := range g.attempts {
		if time.Since(attempt.started) >= loginLockWindow {
			delete(g.attempts, key)
		}
	}
}

func normalizeLogin(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}