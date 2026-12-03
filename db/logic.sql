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
		'notification_states'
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
		AND table_name NOT IN ('workspace_members', 'workspace_invites', 'vm_ssh_credentials')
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
		AND table_name NOT IN ('workspace_members', 'workspace_invites', 'vm_ssh_credentials')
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

END
$$;

GRANT USAGE ON SCHEMA public TO gdf_control;

GRANT SELECT, INSERT, UPDATE ON users, password_reset_tokens, workspaces, team_members TO gdf_control;

GRANT SELECT, INSERT, UPDATE, DELETE ON workspace_members, workspace_invites, project_members, terminal_tickets, webhook_receipts TO gdf_control;

GRANT SELECT ON roles, role_permissions, deployment_limits, projects, virtual_machines, integration_configs TO gdf_control;

GRANT INSERT ON integration_events TO gdf_control;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO gdf_control;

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
		'integration_events',
		'terminal_tickets'
	] LOOP
		EXECUTE format('CREATE POLICY control_service ON %I TO gdf_control USING(true) WITH CHECK(true)', entity);
	END LOOP;

END
$$;

CREATE FUNCTION validate_task_links() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parent_project uuid; sprint_project uuid;
BEGIN
	PERFORM pg_advisory_xact_lock(hashtextextended(NEW.workspace_id::text, 701));
	IF NEW.status IS NOT NULL AND NEW.status NOT IN ('backlog','todo','in_progress','review','testing','done') THEN
		RAISE EXCEPTION 'invalid task status' USING ERRCODE='23514';
	END IF;
	IF NEW.parent_id IS NOT NULL THEN
		SELECT project_id INTO parent_project FROM tasks WHERE id=NEW.parent_id AND workspace_id=NEW.workspace_id;
		IF NOT FOUND OR parent_project IS DISTINCT FROM NEW.project_id OR NEW.parent_id=NEW.id THEN
			RAISE EXCEPTION 'invalid parent task' USING ERRCODE='23514';
		END IF;
		IF EXISTS (WITH RECURSIVE ancestors AS (
			SELECT id,parent_id FROM tasks WHERE id=NEW.parent_id
			UNION SELECT t.id,t.parent_id FROM tasks t JOIN ancestors a ON t.id=a.parent_id
		) SELECT 1 FROM ancestors WHERE id=NEW.id) THEN
			RAISE EXCEPTION 'task cycle' USING ERRCODE='23514';
		END IF;
	END IF;
	IF TG_OP='UPDATE' AND NEW.project_id IS DISTINCT FROM OLD.project_id AND EXISTS (
		SELECT 1 FROM tasks WHERE parent_id=NEW.id AND project_id IS DISTINCT FROM NEW.project_id
	) THEN RAISE EXCEPTION 'move child tasks first' USING ERRCODE='23514'; END IF;
	IF NEW.sprint_id IS NOT NULL THEN
		SELECT project_id,name INTO sprint_project,NEW.sprint FROM sprints WHERE id=NEW.sprint_id AND workspace_id=NEW.workspace_id;
		IF NOT FOUND OR sprint_project IS DISTINCT FROM NEW.project_id THEN
			RAISE EXCEPTION 'sprint outside project' USING ERRCODE='23514';
		END IF;
	ELSIF TG_OP='UPDATE' AND OLD.sprint_id IS NOT NULL THEN NEW.sprint:=NULL;
	END IF;
	RETURN NEW;
END $$;

CREATE TRIGGER task_links_valid BEFORE INSERT OR UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION validate_task_links();

CREATE FUNCTION record_user_history() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE field text; before jsonb; after jsonb; actor uuid; actor_name text; target text; parent_field text;
BEGIN
	after:=to_jsonb(NEW); before:=CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
	SELECT m.member_id,coalesce(nullif(u.full_name,''),u.email) INTO actor,actor_name
	FROM workspace_members m JOIN users u ON u.id=m.user_id
	WHERE m.workspace_id=NEW.workspace_id AND u.id=nullif(current_setting('gdf.user_id',true),'')::uuid;
	actor_name:=coalesce(actor_name,'Системное изменение');
	target:=CASE TG_TABLE_NAME WHEN 'tasks' THEN 'task_history' WHEN 'defects' THEN 'defect_history' ELSE 'release_history' END;
	parent_field:=CASE TG_TABLE_NAME WHEN 'tasks' THEN 'task_id' WHEN 'defects' THEN 'defect_id' ELSE 'release_id' END;
	FOR field IN SELECT jsonb_object_keys(after) LOOP
		IF field IN ('id','workspace_id','created_date','updated_date','updated_at') THEN CONTINUE; END IF;
		IF (after->field) IS DISTINCT FROM (before->field) THEN
			EXECUTE format('INSERT INTO %I(%I,workspace_id,author_id,author_name,action,from_value,to_value) VALUES($1,$2,$3,$4,$5,$6,$7)',target,parent_field)
			USING NEW.id,NEW.workspace_id,actor,actor_name,field,before->>field,after->>field;
		END IF;
	END LOOP;
	RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION record_user_history() FROM PUBLIC;
CREATE TRIGGER user_history AFTER INSERT OR UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION record_user_history();
CREATE TRIGGER user_history AFTER INSERT OR UPDATE ON defects FOR EACH ROW EXECUTE FUNCTION record_user_history();
CREATE TRIGGER user_history AFTER INSERT OR UPDATE ON releases FOR EACH ROW EXECUTE FUNCTION record_user_history();
REVOKE INSERT,UPDATE,DELETE ON task_history,defect_history,release_history FROM gdf_runtime;

CREATE FUNCTION sync_task_worklog() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target uuid; delta numeric;
BEGIN
	target:=CASE WHEN TG_OP='DELETE' THEN OLD.task_id ELSE NEW.task_id END;
	IF TG_OP='UPDATE' AND NEW.task_id<>OLD.task_id THEN RAISE EXCEPTION 'cannot move worklog' USING ERRCODE='23514'; END IF;
	delta:=CASE WHEN TG_OP='DELETE' THEN -OLD.hours WHEN TG_OP='UPDATE' THEN NEW.hours-OLD.hours ELSE NEW.hours END;
	UPDATE tasks SET spent_hours=coalesce(spent_hours,0)+delta WHERE id=target;
	RETURN NULL;
END $$;

CREATE TRIGGER task_worklog_total AFTER INSERT OR UPDATE OR DELETE ON task_worklog FOR EACH ROW EXECUTE FUNCTION sync_task_worklog();

CREATE FUNCTION validate_checkin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF NEW.load NOT BETWEEN 0 AND 100 OR NEW.progress NOT BETWEEN 0 AND 100 OR NEW.daily_rating NOT BETWEEN 1 AND 5 THEN
		RAISE EXCEPTION 'invalid checkin value' USING ERRCODE='23514';
	END IF;
	RETURN NEW;
END $$;

CREATE TRIGGER checkin_values BEFORE INSERT OR UPDATE ON team_checkins FOR EACH ROW EXECUTE FUNCTION validate_checkin();

CREATE FUNCTION apply_checkin_state() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
	IF NOT EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id=NEW.workspace_id
		AND member_id=NEW.member_id AND user_id=nullif(current_setting('gdf.user_id',true),'')::uuid) THEN
		RAISE EXCEPTION 'checkin author mismatch' USING ERRCODE='42501';
	END IF;
	UPDATE team_members SET load=NEW.load,progress=NEW.progress,state=NEW.state
	WHERE id=NEW.member_id AND workspace_id=NEW.workspace_id;
	RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION apply_checkin_state() FROM PUBLIC;
CREATE TRIGGER checkin_state AFTER INSERT ON team_checkins FOR EACH ROW EXECUTE FUNCTION apply_checkin_state();

CREATE FUNCTION maintain_sprint_tasks() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF NEW.project_id IS DISTINCT FROM OLD.project_id AND EXISTS(SELECT 1 FROM tasks WHERE sprint_id=OLD.id) THEN
		RAISE EXCEPTION 'sprint with tasks cannot change project' USING ERRCODE='23514';
	END IF;
	IF NEW.name IS DISTINCT FROM OLD.name THEN
		UPDATE tasks SET sprint=NEW.name WHERE sprint_id=NEW.id;
	END IF;
	RETURN NEW;
END $$;

CREATE TRIGGER sprint_tasks AFTER UPDATE ON sprints FOR EACH ROW EXECUTE FUNCTION maintain_sprint_tasks();

CREATE FUNCTION validate_worklog_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF NEW.hours IS NULL OR NEW.hours <= 0 OR NEW.hours > 24 OR NEW.note IS NULL OR btrim(NEW.note)='' THEN
		RAISE EXCEPTION 'hours must be between 0.01 and 24 and note is required' USING ERRCODE='23514';
	END IF;
	IF TG_OP='UPDATE' AND (to_jsonb(NEW)->>'task_id' IS DISTINCT FROM to_jsonb(OLD)->>'task_id'
		OR to_jsonb(NEW)->>'release_id' IS DISTINCT FROM to_jsonb(OLD)->>'release_id') THEN
		RAISE EXCEPTION 'cannot move worklog' USING ERRCODE='23514';
	END IF;
	RETURN NEW;
END $$;

CREATE TRIGGER worklog_values BEFORE INSERT OR UPDATE ON task_worklog FOR EACH ROW EXECUTE FUNCTION validate_worklog_record();
CREATE TRIGGER worklog_values BEFORE INSERT OR UPDATE ON release_worklog FOR EACH ROW EXECUTE FUNCTION validate_worklog_record();

CREATE FUNCTION record_release_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE actor uuid; actor_name text; previous jsonb; current_value jsonb;
BEGIN
	SELECT m.member_id,coalesce(nullif(u.full_name,''),u.email) INTO actor,actor_name
	FROM workspace_members m JOIN users u ON u.id=m.user_id
	WHERE m.workspace_id=NEW.workspace_id AND u.id=nullif(current_setting('gdf.user_id',true),'')::uuid;
	current_value:=jsonb_build_object('status',NEW.status,'version',coalesce(to_jsonb(NEW)->>'version',to_jsonb(NEW)->>'target_version'),'environment',NEW.environment);
	IF TG_OP='UPDATE' THEN
		previous:=jsonb_build_object('status',OLD.status,'version',coalesce(to_jsonb(OLD)->>'version',to_jsonb(OLD)->>'target_version'),'environment',OLD.environment);
		IF previous=current_value THEN RETURN NEW; END IF;
	END IF;
	INSERT INTO release_history(release_id,workspace_id,author_id,author_name,action,from_value,to_value)
	VALUES(NEW.release_id,NEW.workspace_id,actor,coalesce(actor_name,'Системное изменение'),
		CASE TG_TABLE_NAME WHEN 'release_approvals' THEN 'approval' ELSE 'deployment' END,previous::text,current_value::text);
	RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION record_release_activity() FROM PUBLIC;
CREATE TRIGGER release_activity AFTER INSERT OR UPDATE ON release_approvals FOR EACH ROW EXECUTE FUNCTION record_release_activity();
CREATE TRIGGER release_activity AFTER INSERT OR UPDATE ON release_deployments FOR EACH ROW EXECUTE FUNCTION record_release_activity();

GRANT SELECT,INSERT,UPDATE,DELETE ON document_comments TO gdf_runtime;
CREATE TRIGGER atomic_audit AFTER INSERT OR UPDATE OR DELETE ON document_comments FOR EACH ROW EXECUTE FUNCTION atomic_business_audit();

CREATE FUNCTION protect_approved_document() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	IF OLD.status='approved' AND
		(to_jsonb(NEW)-ARRAY['status','updated_date']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','updated_date']) THEN
		RAISE EXCEPTION 'Верните документ на ревью перед редактированием' USING ERRCODE='23514';
	END IF;
	RETURN NEW;
END $$;

CREATE TRIGGER approved_document BEFORE UPDATE ON documents FOR EACH ROW EXECUTE FUNCTION protect_approved_document();

ALTER TABLE vm_ssh_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE vm_ssh_credentials FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_scope ON vm_ssh_credentials TO gdf_runtime
	USING (workspace_id = current_workspace())
	WITH CHECK (workspace_id = current_workspace() AND EXISTS (SELECT 1 FROM virtual_machines v WHERE v.id = vm_id AND v.workspace_id = current_workspace()));
GRANT SELECT, INSERT, UPDATE, DELETE ON vm_ssh_credentials TO gdf_runtime;
