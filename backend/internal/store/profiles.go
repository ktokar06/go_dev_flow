package store

import (
	"context"
	"encoding/json"
	"fmt"
	"time"
)

type Profile struct {
	UserID    string         `json:"user_id"`
	PhotoURI  string         `json:"photo_uri,omitempty"`
	Metadata  map[string]any `json:"metadata"`
	UpdatedAt time.Time      `json:"updated_at"`
}

func (p *Postgres) GetProfile(ctx context.Context, userID string) (Profile, error) {
	profile := Profile{UserID: userID, Metadata: map[string]any{}}
	var raw []byte
	err := p.Pool.QueryRowxContext(ctx, `select coalesce(photo_uri,''), metadata, updated_at from user_profiles where user_id=$1`, userID).Scan(&profile.PhotoURI, &raw, &profile.UpdatedAt)

	if err != nil {
		return profile, err
	}

	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &profile.Metadata); err != nil {
			return profile, fmt.Errorf("decode profile metadata: %w", err)
		}
	}

	return profile, nil
}

func (p *Postgres) SaveProfile(ctx context.Context, profile Profile) (Profile, error) {
	raw, err := json.Marshal(profile.Metadata)

	if err != nil {
		return profile, err
	}

	_, err = p.Pool.ExecContext(ctx, `insert into user_profiles (user_id, photo_uri, metadata, updated_at) values ($1, nullif($2,''), $3::jsonb, now())
		on conflict (user_id) do update set photo_uri = excluded.photo_uri, metadata = excluded.metadata, updated_at = now()`, profile.UserID, profile.PhotoURI, string(raw))

	if err != nil {
		return profile, err
	}

	return p.GetProfile(ctx, profile.UserID)
}