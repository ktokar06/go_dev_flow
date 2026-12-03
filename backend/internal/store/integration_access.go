package store

import (
	"context"
	"encoding/json"
)

func (p *Postgres) IntegrationAllowed(ctx context.Context, workspace Workspace, key, action string) bool {
	if key != "jenkins" && key != "kafka" && key != "n8n" {
		return false
	}

	if action != "read" && action != "test" && action != "execute" && action != "configure" {
		return false
	}

	if workspace.Role == WorkspaceOwner || workspace.Role == WorkspaceAdmin {
		return true
	}

	if action == "configure" {
		return false
	}

	var raw []byte

	if err := p.Pool.GetContext(ctx, &raw, `select professional_roles from workspace_members where workspace_id=$1 and member_id=$2`, workspace.ID, workspace.MemberID); err != nil {
		return false
	}

	var roles []string

	if json.Unmarshal(raw, &roles) != nil {
		return false
	}

	roles = append(roles, workspace.ProfessionalRole)

	for _, role := range roles {
		if IntegrationRoleAllows(role, key, action) {
			return true
		}
	}

	return false
}

func IntegrationRoleAllows(role, key, action string) bool {
	if key != "jenkins" && key != "kafka" && key != "n8n" {
		return false
	}

	if action == "configure" {
		return false
	}

	if role == "devops" {
		return action == "read" || action == "test" || action == "execute"
	}

	if action != "read" {
		return false
	}

	switch role {
	case "team_lead", "backend", "fullstack":
		return true
	case "frontend", "qa", "dba":
		return key == "jenkins"
	default:
		return false
	}
}