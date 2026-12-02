package store

import (
	"context"
	"errors"
)

func (p *Postgres) CheckServiceRole(ctx context.Context, role string) error {
	var unsafe bool
	err := p.Pool.GetContext(ctx, &unsafe, `select
 exists(select 1 from pg_roles where rolname=current_user and (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb))
 or exists(select 1 from pg_roles r where r.rolname<>current_user and pg_has_role(current_user,r.oid,'MEMBER') and r.rolname<>$1)
 or exists(select 1 from pg_class where relnamespace='public'::regnamespace and relowner=(select oid from pg_roles where rolname=current_user))
 or has_schema_privilege(current_user,'public','CREATE')
 or not pg_has_role(current_user,$1,'MEMBER')`, role)
	if err != nil {
		return err
	}
	if unsafe {
		return errors.New("unsafe service DB role; use the dedicated control/jobs login")
	}
	return nil
}