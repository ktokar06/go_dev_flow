package store

import (
	"context"
	"encoding/json"
)

func (p *Postgres) DatabaseSchema(ctx context.Context, entity string) (map[string]any, error) {
	name, err := table(entity)

	if err != nil {
		return nil, err
	}

	var raw []byte
	err = p.Pool.GetContext(ctx, &raw, `select `+databaseTableMetadata+` from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=$1 and c.relkind in ('r','p')`, name)

	if err != nil {
		return nil, err
	}

	var result map[string]any
	err = json.Unmarshal(raw, &result)
	return result, err
}

func (p *Postgres) DatabaseCatalog(ctx context.Context) ([]map[string]any, error) {
	var raw []byte
	err := p.Pool.GetContext(ctx, &raw, `select coalesce(jsonb_agg(metadata order by metadata->>'name'),'[]'::jsonb) from (select `+databaseTableMetadata+` as metadata from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p')) catalog`)

	if err != nil {
		return nil, err
	}

	var result []map[string]any
	err = json.Unmarshal(raw, &result)
	return result, err
}

const databaseTableMetadata = `jsonb_build_object(
		'name',c.relname,
		'fields',coalesce((select jsonb_agg(jsonb_build_object(
			'name',a.attname,'type',format_type(a.atttypid,a.atttypmod),
			'nullable',not a.attnotnull,
			'primary',exists(select 1 from pg_constraint k where k.conrelid=c.oid and k.contype='p' and a.attnum=any(k.conkey))
		) order by a.attnum) from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped),'[]'::jsonb),
		'indexes',coalesce((select jsonb_agg(jsonb_build_object('name',i.relname,'unique',x.indisunique,'definition',pg_get_indexdef(i.oid)) order by i.relname) from pg_index x join pg_class i on i.oid=x.indexrelid where x.indrelid=c.oid),'[]'::jsonb),
		'relations',coalesce((select jsonb_agg(jsonb_build_object(
			'name',k.conname,'definition',pg_get_constraintdef(k.oid),
			'target_table',(select relname from pg_class where oid=k.confrelid),
			'columns',(select jsonb_agg(a.attname order by keys.ordinality) from unnest(k.conkey) with ordinality keys(attnum,ordinality) join pg_attribute a on a.attrelid=k.conrelid and a.attnum=keys.attnum),
			'target_columns',(select jsonb_agg(a.attname order by keys.ordinality) from unnest(k.confkey) with ordinality keys(attnum,ordinality) join pg_attribute a on a.attrelid=k.confrelid and a.attnum=keys.attnum)
		) order by k.conname) from pg_constraint k where k.conrelid=c.oid and k.contype='f'),'[]'::jsonb)
	)`