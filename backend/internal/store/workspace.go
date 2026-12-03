package store

import (
	"sort"
	"strings"
	"time"

	"github.com/lib/pq"
)

type Workspace struct {
	ID                string         `json:"id" db:"id"`
	Type              string         `json:"type" db:"type"`
	Name              string         `json:"name" db:"name"`
	Role              string         `json:"role" db:"role"`
	ProfessionalRole  string         `json:"professional_role" db:"professional_role"`
	ProfessionalRoles pq.StringArray `json:"professional_roles" db:"professional_roles"`
	MemberID          string         `json:"member_id" db:"member_id"`
	CreatedAt         time.Time      `json:"created_at" db:"created_at"`
}

func (w Workspace) Specializations() []string {
	roles := append([]string{}, w.ProfessionalRoles...)

	if len(roles) == 0 && w.ProfessionalRole != "" {
		roles = append(roles, w.ProfessionalRole)
	}

	seen := map[string]bool{}

	for _, role := range roles {
		if role == "fullstack" {
			seen["frontend"], seen["backend"] = true, true
		} else {
			seen[role] = true
		}
	}

	result := []string{}

	for role := range seen {
		result = append(result, role)
	}

	sort.Strings(result)
	return result
}

func (w Workspace) StreamScope() string {
	if w.Role == WorkspaceOwner || w.Role == WorkspaceAdmin {
		return ""
	}

	streams := []string{}

	for _, role := range w.Specializations() {
		switch role {
		case "team_lead":
			return ""
		case "frontend", "backend", "devops", "qa":
			streams = append(streams, role)
		case "dba":
			streams = append(streams, "database")
		}
	}

	sort.Strings(streams)
	return strings.Join(streams, ",")
}