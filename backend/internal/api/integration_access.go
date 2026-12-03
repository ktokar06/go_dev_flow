package api

import (
	"context"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
)

type integrationAccess struct {
	Resources []string `json:"resources"`
	Workflows []string `json:"workflows,omitempty"`
}

var resourceSegment = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$`)

func (p integrationAccess) validate(key string) error {
	if len(p.Workflows) > 100 || (key != "n8n" && len(p.Workflows) > 0) {
		return errors.New("invalid workflows")
	}

	workflowIDs := map[string]bool{}

	for _, id := range p.Workflows {
		if !resourceSegment.MatchString(id) || workflowIDs[id] {
			return errors.New("invalid or duplicate workflow ID")
		}

		workflowIDs[id] = true
	}

	if len(p.Resources) > 100 {
		return errors.New("too many resources")
	}

	seen := map[string]bool{}

	for _, resource := range p.Resources {
		if len(resource) > 1000 || seen[resource] {
			return errors.New("invalid or duplicate resource")
		}

		seen[resource] = true
		parts := strings.Split(resource, "/")

		if key != "jenkins" && len(parts) != 1 {
			return errors.New("resource must be one name")
		}

		for _, part := range parts {
			if !resourceSegment.MatchString(part) {
				return errors.New("invalid resource name")
			}
		}
	}

	return nil
}

func (a *API) integrationAccess(ctx context.Context, key string) (integrationAccess, error) {
	var raw []byte
	err := a.postgres.Pool.GetContext(ctx, &raw, `select access_policy from integration_configs where integration_key=$1`, key)
	var policy integrationAccess

	if err != nil {
		return policy, err
	}

	if err = json.Unmarshal(raw, &policy); err != nil {
		return policy, err
	}

	return policy, policy.validate(key)
}

func (a *API) integrationAllowed(ctx context.Context, key, action string) bool {
	if a.workspace == nil {
		return false
	}

	return a.postgres.IntegrationAllowed(ctx, *a.workspace, key, action)
}