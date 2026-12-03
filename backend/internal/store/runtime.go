package store

import (
	"context"
	"errors"
	"github.com/jmoiron/sqlx"
	"time"
)

func (p *Postgres) OpenRuntime(ctx context.Context, url string) error {
	if url == "" {
		return errors.New("RUNTIME_DATABASE_URL is required")
	}

	runtime, err := NewPostgres(ctx, url)

	if err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	var unsafe bool
	err = runtime.Pool.GetContext(ctx, &unsafe, `select
	 exists(select 1 from pg_roles where rolname=current_user and (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb))
	 or exists(select 1 from pg_roles r where r.rolname<>current_user and pg_has_role(current_user,r.oid,'MEMBER') and r.rolname<>'gdf_runtime')
	 or exists(select 1 from pg_class where relnamespace='public'::regnamespace and relowner=(select oid from pg_roles where rolname=current_user))
	 or has_column_privilege(current_user,'users','password_hash','SELECT')
	 or has_table_privilege(current_user,'users','UPDATE')
	 or has_table_privilege(current_user,'workspaces','UPDATE')
	 or has_schema_privilege(current_user,'public','CREATE')
	 or has_table_privilege(current_user,'deployment_limits','UPDATE')
	 or not pg_has_role(current_user,'gdf_runtime','MEMBER')`)

	if err != nil || unsafe {
		runtime.Close()

		if err != nil {
			return err
		}

		return errors.New("runtime database login has unsafe privileges")
	}

	p.Runtime = runtime.Pool.(*sqlx.DB)
	return nil
}