CREATE OR REPLACE FUNCTION current_workspace ()
    RETURNS uuid
    LANGUAGE sql
    STABLE
    AS $$
    SELECT
        nullif (current_setting('gdf.workspace_id', TRUE), '')::uuid
$$;

CREATE OR REPLACE FUNCTION workspace_access (target uuid)
    RETURNS boolean
    LANGUAGE sql
    STABLE
    AS $$
    SELECT
        target = current_workspace ()
        AND EXISTS (
            SELECT
                1
            FROM
                workspace_members
            WHERE
                workspace_id = target
                AND user_id = nullif (current_setting('gdf.user_id', TRUE), '')::uuid)
$$;

CREATE OR REPLACE FUNCTION workspace_project_access (project uuid)
    RETURNS boolean
    LANGUAGE sql
    STABLE
    AS $$
    SELECT
        project IS NULL
        OR EXISTS (
            SELECT
                1
            FROM
                workspace_members m
            WHERE
                m.workspace_id = current_workspace ()
                AND m.user_id = nullif (current_setting('gdf.user_id', TRUE), '')::uuid
                AND (m.role IN ('owner', 'admin')
                    OR EXISTS (
                        SELECT
                            1
                        FROM
                            project_members pm
                        WHERE
                            pm.project_id = project
                            AND pm.member_id = m.member_id)))
$$;

DO $$
DECLARE
    entity text;

BEGIN
    IF NOT EXISTS (
        SELECT
            1
        FROM
            pg_roles
        WHERE
            rolname = 'gdf_runtime') THEN
        CREATE ROLE gdf_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS;
    END IF;

    EXECUTE format('GRANT gdf_runtime TO %I', CURRENT_USER);
    FOREACH entity IN ARRAY ARRAY[
        'projects',
        'team_members',
        'meetings',
        'tasks',
        'test_cases',
        'defects',
        'test_runs',
        'releases',
        'release_gate_runs',
        'release_approvals',
        'release_deployments',
        'audit_logs',
        'documents',
        'integration_events',
        'meeting_participants',
        'project_members',
        'task_comments',
        'task_history',
        'task_worklog',
        'defect_comments',
        'defect_history',
        'release_comments',
        'release_history',
        'release_worklog',
        'code_files',
        'file_attachments',
        'integration_configs',
        'sprints',
        'task_links',
        'notifications',
        'team_checkins',
        'project_invites',
        'access_requests',
        'test_case_comments',
        'services',
        'virtual_machines',
        'db_migrations',
        'uploaded_files',
        'notification_states',
        'background_jobs',
        'job_outbox'
    ] LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', entity);
        EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON %I TO gdf_runtime', entity);
    END LOOP;

END
$$;

GRANT USAGE ON SCHEMA public TO gdf_runtime;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO gdf_runtime;

REVOKE ALL ON users FROM gdf_runtime;

GRANT SELECT (id, email, full_name, platform_role, auth_version, active_workspace_id) ON users TO gdf_runtime;

GRANT SELECT ON roles, role_permissions, workspace_members, workspaces TO gdf_runtime;

GRANT SELECT, INSERT, UPDATE ON user_profiles TO gdf_runtime;

CREATE OR REPLACE FUNCTION enforce_workspace_links ()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    relation record;
    target uuid;
    field text;
    value text;

BEGIN
    IF TG_OP = 'UPDATE' AND NEW.workspace_id <> OLD.workspace_id THEN
        RAISE EXCEPTION 'workspace is immutable'
            USING ERRCODE = '23514';
    END IF;

    FOR relation IN
    SELECT
        c.confrelid::regclass AS target_table,
        a.attname AS source_field,
        b.attname AS target_field
    FROM
        pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid
            AND a.attnum = c.conkey[1]
        JOIN pg_attribute b ON b.attrelid = c.confrelid
            AND b.attnum = c.confkey[1]
    WHERE
        c.contype = 'f'
        AND c.conrelid = TG_RELID
        AND array_length(c.conkey, 1) = 1
        AND EXISTS (
            SELECT
                1
            FROM
                pg_attribute x
            WHERE
                x.attrelid = c.confrelid
                AND x.attname = 'workspace_id'
                AND NOT x.attisdropped)
    LOOP
        value := to_jsonb (NEW) ->> relation.source_field;
        IF value IS NOT NULL THEN
            EXECUTE format('SELECT workspace_id FROM %s WHERE %I::text=$1', relation.target_table, relation.target_field) INTO target
            USING value;
            IF target IS DISTINCT FROM NEW.workspace_id THEN
                RAISE EXCEPTION 'cross-workspace reference'
                    USING ERRCODE = '23514';
            END IF;
        END IF;
    END LOOP;

    IF TG_TABLE_NAME = 'file_attachments' THEN
        SELECT
            workspace_id
        INTO
            target
        FROM
            uploaded_files
        WHERE
            file_uri = NEW.file_uri;
        IF target IS DISTINCT FROM NEW.workspace_id THEN
            RAISE EXCEPTION 'cross-workspace file'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    IF TG_TABLE_NAME = 'project_members' THEN
        IF NOT EXISTS (
            SELECT
                1
            FROM
                workspace_members m
            WHERE
                m.workspace_id = NEW.workspace_id
                AND m.member_id = NEW.member_id) THEN
            RAISE EXCEPTION 'workspace membership required'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;

END
$$;

CREATE OR REPLACE FUNCTION enforce_workspace_member ()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    kind text;
    OWNER uuid;
    member_workspace uuid;

BEGIN
    SELECT
        type,
        personal_owner_id
    INTO
        kind,
        OWNER
    FROM
        workspaces
    WHERE
        id = NEW.workspace_id
    FOR UPDATE;
    SELECT
        workspace_id
    INTO
        member_workspace
    FROM
        team_members
    WHERE
        id = NEW.member_id;
    IF member_workspace IS DISTINCT FROM NEW.workspace_id OR (kind = 'personal' AND (NEW.user_id <> OWNER OR NEW.role <> 'owner')) THEN
        RAISE EXCEPTION 'invalid workspace membership'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;

END
$$;

CREATE TRIGGER workspace_member_links
    BEFORE INSERT OR UPDATE ON workspace_members
    FOR EACH ROW
    EXECUTE FUNCTION enforce_workspace_member ();

CREATE OR REPLACE FUNCTION workspace_row_access (entity text, item jsonb)
    RETURNS boolean
    LANGUAGE plpgsql
    STABLE
    AS $$
DECLARE
    parent record;
    allowed boolean;
    value text;

BEGIN
    IF entity = 'projects' THEN
        RETURN workspace_project_access ((item ->> 'id')::uuid);
    END IF;

    IF entity <> 'project_members' AND item ->> 'project_id' IS NOT NULL AND NOT workspace_project_access ((item ->> 'project_id')::uuid) THEN
        RETURN FALSE;
    END IF;

    FOR parent IN
    SELECT
        *
    FROM (
        VALUES ('task_id', 'tasks'),
            ('linked_task_id', 'tasks'),
            ('defect_id', 'defects'),
            ('test_case_id', 'test_cases'),
            ('document_id', 'documents'),
            ('release_id', 'releases'),
            ('notification_id', 'notifications'),
            ('meeting_id', 'meetings')) AS refs (field, relation)
        LOOP
            value := item ->> parent.field;
        IF value IS NOT NULL THEN
            EXECUTE format('SELECT EXISTS(SELECT 1 FROM %I WHERE id=$1::uuid)', parent.relation) INTO allowed
            USING value;
            IF NOT allowed THEN
                RETURN FALSE;
            END IF;
        END IF;
    END LOOP;

    RETURN TRUE;

END
$$;

DO $$
DECLARE
    entity record;

BEGIN
    FOR entity IN
    SELECT
        table_name
    FROM
        information_schema.columns
    WHERE
        table_schema = current_schema()
        AND column_name = 'workspace_id'
        AND table_name NOT IN ('workspace_members', 'workspace_invites')
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', entity.table_name);
        EXECUTE format(
            'CREATE POLICY workspace_isolation ON %I TO gdf_runtime USING(workspace_access(workspace_id) AND workspace_row_access(%L,to_jsonb(%I))) WITH CHECK(workspace_access(workspace_id) AND workspace_row_access(%L,to_jsonb(%I)))', entity.table_name, entity.table_name, entity.table_name, entity.table_name, entity.table_name
        );
    END LOOP;

END
$$;

DO $$
DECLARE
    entity record;

BEGIN
    FOR entity IN
    SELECT
        table_name
    FROM
        information_schema.columns
    WHERE
        table_schema = current_schema()
        AND column_name = 'workspace_id'
        AND table_name NOT IN ('workspace_members', 'workspace_invites')
    LOOP
        EXECUTE format('CREATE TRIGGER workspace_links BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION enforce_workspace_links()', entity.table_name);
    END LOOP;

END
$$;

REVOKE ALL ON deployment_limits, resource_leases FROM PUBLIC, gdf_runtime;

CREATE OR REPLACE FUNCTION reserve_resource (resource_kind text, amount bigint)
    RETURNS uuid
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, public
    AS $$
DECLARE
    scope uuid;
    actor uuid;
    lease uuid;
    used_bytes bigint;
    used_count bigint;
    own_count bigint;

BEGIN
    scope := public.current_workspace ();
    actor := nullif (current_setting('gdf.user_id', TRUE), '')::uuid;
    IF NOT public.workspace_access (scope) OR resource_kind NOT IN ('upload', 'terminal') OR amount < 0 THEN
        RAISE EXCEPTION 'resource denied'
            USING ERRCODE = '42501';
    END IF;

    PERFORM
        1
    FROM
        public.workspaces
    WHERE
        id = scope
    FOR UPDATE;
    DELETE FROM public.resource_leases
    WHERE workspace_id = scope
        AND expires_at <= now();
    IF resource_kind = 'upload' THEN
        SELECT
            coalesce(sum(size_bytes), 0),
            count(*)
        INTO
            used_bytes,
            used_count
        FROM
            public.uploaded_files
        WHERE
            workspace_id = scope;
        SELECT
            used_bytes + coalesce(sum(bytes), 0),
            used_count + count(*)
        INTO
            used_bytes,
            used_count
        FROM
            public.resource_leases
        WHERE
            workspace_id = scope
            AND kind = 'upload';
        IF used_bytes + amount > (
            SELECT
                value
            FROM
                public.deployment_limits
            WHERE
                name = 'upload_bytes') OR used_count >= (
        SELECT
            value
        FROM
            public.deployment_limits
        WHERE
            name = 'upload_files') THEN
            RAISE EXCEPTION 'workspace upload quota exceeded'
                USING ERRCODE = 'P0001';
        END IF;
    ELSE
        SELECT
            count(*),
            count(*) FILTER (WHERE user_id = actor)
        INTO
            used_count,
            own_count
        FROM
            public.resource_leases
        WHERE
            workspace_id = scope
            AND kind = 'terminal';
        IF used_count >= (
            SELECT
                value
            FROM
                public.deployment_limits
            WHERE
                name = 'terminals_per_workspace') OR own_count >= (
        SELECT
            value
        FROM
            public.deployment_limits
        WHERE
            name = 'terminals_per_user') THEN
            RAISE EXCEPTION 'terminal quota exceeded'
                USING ERRCODE = 'P0001';
        END IF;
    END IF;
    lease := gen_random_uuid ();
    INSERT INTO public.resource_leases (id, workspace_id, user_id, kind, bytes, expires_at)
        VALUES (lease, scope, actor, resource_kind, amount, now() + CASE WHEN resource_kind = 'upload' THEN
                interval '2 minutes'
            ELSE
                interval '30 seconds'
            END);
    RETURN lease;

END
$$;

CREATE OR REPLACE FUNCTION renew_terminal (lease uuid)
    RETURNS boolean
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, public
    AS $$
BEGIN
    UPDATE
        public.resource_leases
    SET
        expires_at = now() + interval '30 seconds'
    WHERE
        id = lease
        AND workspace_id = public.current_workspace ()
        AND user_id = nullif (current_setting('gdf.user_id', TRUE), '')::uuid
        AND kind = 'terminal'
        AND expires_at > now()
        AND public.workspace_access (workspace_id);
    RETURN FOUND;

END
$$;

CREATE OR REPLACE FUNCTION release_resource (lease uuid)
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, public
    AS $$
BEGIN
    DELETE FROM public.resource_leases
    WHERE id = lease
        AND workspace_id = public.current_workspace ()
        AND user_id = nullif (current_setting('gdf.user_id', TRUE), '')::uuid;

END
$$;

CREATE OR REPLACE FUNCTION commit_upload (lease uuid, uri text, filename text, media text, size bigint)
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, public
    AS $$
DECLARE
    reservation public.resource_leases;

BEGIN
    PERFORM
        1
    FROM
        public.workspaces
    WHERE
        id = public.current_workspace ()
    FOR UPDATE;
    SELECT
        *
    INTO
        reservation
    FROM
        public.resource_leases
    WHERE
        id = lease
        AND workspace_id = public.current_workspace ()
        AND user_id = nullif (current_setting('gdf.user_id', TRUE), '')::uuid
        AND kind = 'upload'
        AND expires_at > now()
    FOR UPDATE;
    IF NOT FOUND OR NOT public.workspace_access (reservation.workspace_id) OR size < 0 OR size > reservation.bytes THEN
        RAISE EXCEPTION 'invalid upload reservation'
            USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.uploaded_files (file_uri, user_id, name, mime, size_bytes, workspace_id)
        VALUES (uri, reservation.user_id, filename, media, size, reservation.workspace_id);
    DELETE FROM public.resource_leases
    WHERE id = lease;

END
$$;

REVOKE ALL ON FUNCTION reserve_resource (text, bigint), renew_terminal (uuid), release_resource (uuid), commit_upload (uuid, text, text, text, bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION reserve_resource (text, bigint), renew_terminal (uuid), release_resource (uuid), commit_upload (uuid, text, text, text, bigint) TO gdf_runtime;

REVOKE INSERT, UPDATE, DELETE ON uploaded_files FROM gdf_runtime;

CREATE OR REPLACE FUNCTION limit_company_creation ()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    used bigint;
    maximum bigint;

BEGIN
    IF NEW.type = 'company' AND NEW.created_by IS NOT NULL THEN
        PERFORM
            1
        FROM
            users
        WHERE
            id = NEW.created_by
        FOR UPDATE;
        SELECT
            count(*)
        INTO
            used
        FROM
            workspaces
        WHERE
            created_by = NEW.created_by
            AND type = 'company';
        SELECT
            value
        INTO
            maximum
        FROM
            deployment_limits
        WHERE
            name = 'companies_per_user';
        IF used >= maximum THEN
            RAISE EXCEPTION 'company quota exceeded'
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;

END
$$;

CREATE TRIGGER company_quota
    BEFORE INSERT ON workspaces
    FOR EACH ROW
    EXECUTE FUNCTION limit_company_creation ();

REVOKE ALL ON webhook_receipts, terminal_tickets FROM PUBLIC, gdf_runtime;

CREATE OR REPLACE FUNCTION resolve_member_reference ()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    field text;
    label text;
    item jsonb;
    previous jsonb;
    member uuid;
    display text;
    amount integer;

BEGIN
    field := CASE WHEN TG_TABLE_NAME IN ('tasks', 'defects', 'test_cases') THEN
        'assignee_id'
    ELSE
        'owner_id'
    END;
    label := replace(field, '_id', '_name');
    item := to_jsonb (NEW);
    IF TG_OP = 'UPDATE' THEN
        previous := to_jsonb (OLD);
    END IF;

    IF item ->> field IS NOT NULL THEN
        SELECT
            id,
            name
        INTO
            member,
            display
        FROM
            team_members
        WHERE
            id = (item ->> field)::uuid
            AND workspace_id = NEW.workspace_id;
        IF member IS NULL THEN
            RAISE EXCEPTION 'member outside workspace'
                USING ERRCODE = '23514';
        END IF;
    ELSIF TG_OP = 'UPDATE'
            AND item ->> field IS NULL
            AND previous ->> field IS NOT NULL THEN
            member := NULL;
        display := NULL;
    ELSIF nullif (item ->> label, '') IS NOT NULL
            AND (TG_OP = 'INSERT'
                OR item ->> label IS DISTINCT FROM previous ->> label) THEN
            SELECT
                count(*),
                (array_agg(id))[1]
            INTO
                amount,
                member
            FROM
                team_members
            WHERE
                workspace_id = NEW.workspace_id
                AND name = item ->> label;
        IF amount <> 1 THEN
            RAISE EXCEPTION 'member name must identify exactly one member; use UUID'
                USING ERRCODE = '23514';
        END IF;
        display := item ->> label;
    ELSE
        RETURN NEW;
    END IF;
    NEW := jsonb_populate_record(
        NEW,
        jsonb_build_object(
            field, member,
            label, display
        )
    );
    RETURN NEW;

END
$$;

DO $$
DECLARE
    entity text;

BEGIN
    FOREACH entity IN ARRAY ARRAY['tasks', 'defects', 'test_cases', 'documents', 'projects', 'services'] LOOP
        EXECUTE format('CREATE TRIGGER member_reference BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION resolve_member_reference()', entity);
    END LOOP;

END
$$;

CREATE OR REPLACE FUNCTION atomic_business_audit ()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = pg_catalog, public
    AS $$
DECLARE
    item jsonb;
    record_id uuid;
    scope uuid;
    actor uuid;

BEGIN
    IF TG_OP = 'DELETE' THEN
        item := to_jsonb (OLD);
    ELSE
        item := to_jsonb (NEW);
    END IF;
    scope := CASE WHEN TG_TABLE_NAME = 'workspaces' THEN
        (item ->> 'id')::uuid
    ELSE
        (item ->> 'workspace_id')::uuid
    END;
    actor := nullif (current_setting('gdf.user_id', TRUE), '')::uuid;
    record_id := nullif (item ->> 'id', '')::uuid;
    INSERT INTO public.audit_logs (user_id, action, entity, entity_id, metadata, workspace_id)
        VALUES (actor, lower(TG_OP), replace(TG_TABLE_NAME, '_', '-'), record_id, jsonb_build_object(
            'transaction_id', txid_current(),
            'record_key', coalesce(item ->> 'id', concat_ws(':', item ->> 'project_id', item ->> 'member_id', item ->> 'user_id'))
        ), scope);
    RETURN NULL;

END
$$;

DO $$
DECLARE
    entity text;

BEGIN
    FOREACH entity IN ARRAY ARRAY[
        'workspaces',
        'workspace_members',
        'workspace_invites',
        'projects',
        'project_members',
        'tasks',
        'defects',
        'test_cases',
        'documents',
        'releases',
        'release_gate_runs',
        'release_deployments',
        'integration_configs',
        'uploaded_files',
        'access_requests',
        'virtual_machines',
        'team_members',
        'meetings',
        'meeting_participants',
        'test_runs',
        'release_approvals',
        'task_comments',
        'task_history',
        'task_worklog',
        'defect_comments',
        'defect_history',
        'release_comments',
        'release_history',
        'release_worklog',
        'code_files',
        'file_attachments',
        'sprints',
        'task_links',
        'notifications',
        'team_checkins',
        'project_invites',
        'test_case_comments',
        'services',
        'db_migrations'
    ] LOOP
        EXECUTE format('CREATE TRIGGER atomic_audit AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION atomic_business_audit()', entity);
    END LOOP;

END
$$;

REVOKE INSERT, UPDATE, DELETE ON audit_logs FROM gdf_runtime;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT
            1
        FROM
            pg_roles
        WHERE
            rolname = 'gdf_control') THEN
        CREATE ROLE gdf_control NOLOGIN NOSUPERUSER NOBYPASSRLS;
    END IF;

    IF NOT EXISTS (
        SELECT
            1
        FROM
            pg_roles
        WHERE
            rolname = 'gdf_jobs') THEN
        CREATE ROLE gdf_jobs NOLOGIN NOSUPERUSER NOBYPASSRLS;
    END IF;

END
$$;

GRANT USAGE ON SCHEMA public TO gdf_control, gdf_jobs;

GRANT SELECT, INSERT, UPDATE ON users, password_reset_tokens, workspaces, team_members TO gdf_control;

GRANT SELECT, INSERT, UPDATE, DELETE ON workspace_members, workspace_invites, project_members, terminal_tickets, webhook_receipts TO gdf_control;

GRANT SELECT ON roles, role_permissions, deployment_limits, projects, virtual_machines, integration_configs TO gdf_control;

GRANT INSERT ON integration_events TO gdf_control;

GRANT SELECT ON users, workspace_members, workspaces, roles, role_permissions TO gdf_jobs;

GRANT SELECT, INSERT, UPDATE, DELETE ON background_jobs, job_outbox, job_dead_letters TO gdf_jobs;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO gdf_control, gdf_jobs;

DO $$
DECLARE
    entity text;

BEGIN
    FOREACH entity IN ARRAY ARRAY[
        'team_members',
        'project_members',
        'projects',
        'virtual_machines',
        'integration_configs',
        'integration_events'
    ] LOOP
        EXECUTE format('CREATE POLICY control_service ON %I TO gdf_control USING(true) WITH CHECK(true)', entity);
    END LOOP;

    FOREACH entity IN ARRAY ARRAY['background_jobs', 'job_outbox'] LOOP
        EXECUTE format('CREATE POLICY jobs_service ON %I TO gdf_jobs USING(true) WITH CHECK(true)', entity);
    END LOOP;

END
$$;