package store

import "time"

type Workspace struct {
	ID               string    `json:"id" db:"id"`
	Type             string    `json:"type" db:"type"`
	Name             string    `json:"name" db:"name"`
	Role             string    `json:"role" db:"role"`
	ProfessionalRole string    `json:"professional_role" db:"professional_role"`
	MemberID         string    `json:"member_id" db:"member_id"`
	CreatedAt        time.Time `json:"created_at" db:"created_at"`
}