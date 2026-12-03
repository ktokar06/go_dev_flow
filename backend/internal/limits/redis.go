package limits

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"time"

	"github.com/redis/go-redis/v9"
)

type Redis struct {
	Client *redis.Client
}

func Open(ctx context.Context, address string) (*Redis, error) {
	options, err := redis.ParseURL(address)

	if err != nil {
		return nil, err
	}

	options.DialTimeout = 2 * time.Second
	options.ReadTimeout = time.Second
	options.WriteTimeout = time.Second
	options.MaxRetries = 0
	options.ContextTimeoutEnabled = true
	client := redis.NewClient(options)

	if err := client.Ping(ctx).Err(); err != nil {
		if closeErr := client.Close(); closeErr != nil {
			return nil, closeErr
		}

		return nil, err
	}

	return &Redis{Client: client}, nil
}

func (r *Redis) Allow(ctx context.Context, namespace, value string, limit int, window time.Duration) (bool, error) {
	hash := sha256.Sum256([]byte(value))
	key := "gdf:limit:" + namespace + ":" + hex.EncodeToString(hash[:])
	ctx, cancel := context.WithTimeout(ctx, time.Second)
	defer cancel()
	count, err := r.Client.Eval(ctx, `local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]); end; return n`, []string{key}, window.Milliseconds()).Int64()

	return count <= int64(limit), err
}