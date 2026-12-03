package authz

type Policy struct {
	streams     map[string]string
	permissions map[string]map[string]bool
	order       []string
}

func New(roles []Role, permissions []Permission) *Policy {
	policy := &Policy{streams: map[string]string{}, permissions: map[string]map[string]bool{}}

	for _, role := range roles {
		policy.order = append(policy.order, role.Name)

		if role.Stream != "" {
			policy.streams[role.Name] = role.Stream
		}
	}

	for _, permission := range permissions {
		if policy.permissions[permission.Role] == nil {
			policy.permissions[permission.Role] = map[string]bool{}
		}

		policy.permissions[permission.Role][permission.Permission] = true
	}

	return policy
}

func (p *Policy) Stream(role string) (string, bool) {
	if !p.KnownRole(role) {
		return "", true
	}

	stream, ok := p.streams[role]

	return stream, ok
}

func (p *Policy) Allows(role, permission string) bool {
	if !p.KnownRole(role) {
		return false
	}

	allowed := p.permissions[role]

	return allowed["*"] || allowed[permission]
}

func (p *Policy) KnownRole(role string) bool {
	for _, known := range p.order {
		if known == role {
			return true
		}
	}

	return false
}

func (p *Policy) KnownStream(stream string) bool {
	for _, known := range p.streams {
		if known == stream {
			return true
		}
	}

	return false
}

func (p *Policy) CanWrite(role, entity string) bool {
	return p.Allows(role, "write."+entity)
}

func (p *Policy) CanRead(role, entity string) bool {
	return p.Allows(role, "read."+entity)
}

func (p *Policy) RoleFor(permission string) string {

	for _, role := range p.order {

		if p.permissions[role][permission] {
			return role
		}
	}

	return ""
}