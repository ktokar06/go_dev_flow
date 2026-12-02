CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE roles (
    name text PRIMARY KEY,
    stream text,
    is_default boolean NOT NULL DEFAULT FALSE
);

CREATE TABLE role_permissions (
    role text NOT NULL REFERENCES roles (name) ON DELETE CASCADE ON UPDATE CASCADE,
    permission text NOT NULL,
    PRIMARY KEY (ROLE, permission)
);

CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    email text NOT NULL UNIQUE,
    full_name text,
    password_hash text NOT NULL,
    role text NOT NULL DEFAULT 'user' REFERENCES roles (name) ON UPDATE CASCADE,
    member_id uuid,
    created_date timestamptz NOT NULL DEFAULT now(),
    updated_date timestamptz NOT NULL DEFAULT now(),
    auth_version bigint NOT NULL DEFAULT 0,
    platform_role text NOT NULL DEFAULT 'user',
    active_workspace_id uuid
);

CREATE TABLE workspaces (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    type text NOT NULL CHECK (type IN ('personal', 'company')),
    name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
    personal_owner_id uuid UNIQUE REFERENCES users (id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((type = 'personal') = (personal_owner_id IS NOT NULL)),
    created_by uuid REFERENCES users (id)
);

CREATE TABLE team_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    name text NOT NULL,
    company text NOT NULL DEFAULT 'GoDevFlow',
    team text,
    team_lead text,
    email text,
    phone text,
    role text,
    stream text,
    specialty text,
    seniority text,
    employment_status text NOT NULL DEFAULT 'active',
    state text,
    capacity_hours numeric(5, 2),
    load integer,
    progress integer,
    hire_date date,
    photo_uri text,
    bio text,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    salary_visible boolean NOT NULL DEFAULT FALSE,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    key text,
    name text NOT NULL,
    methodology text,
    project_type text NOT NULL DEFAULT 'software',
    status text,
    owner_name text,
    progress integer,
    team_size integer,
    repo text,
    start_date date,
    target_date date,
    description text,
    workflow text,
    attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    salary_visible boolean NOT NULL DEFAULT FALSE,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id),
    owner_id uuid REFERENCES team_members (id)
);

CREATE TABLE password_reset_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    used_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE meetings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    title text NOT NULL,
    type text,
    date date,
    start_time text,
    duration integer,
    project_id uuid REFERENCES projects (id) ON DELETE SET NULL,
    organizer_name text,
    link text,
    notes text,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    title text NOT NULL,
    project_id uuid REFERENCES projects (id) ON DELETE SET NULL,
    project_name text,
    status text,
    priority text,
    assignee_name text,
    estimate_hours numeric(6, 2),
    spent_hours numeric(6, 2),
    due_date date,
    sprint text,
    blocked boolean DEFAULT FALSE,
    parent_id uuid REFERENCES tasks (id) ON DELETE SET NULL,
    description text,
    stream text,
    environment text,
    issue_key text,
    type text DEFAULT 'task',
    story_points integer,
    labels text[] DEFAULT '{}',
    reporter_name text,
    epic text,
    rank integer,
    archived_at timestamptz,
    created_date timestamptz NOT NULL DEFAULT now(),
    updated_date timestamptz DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id),
    assignee_id uuid REFERENCES team_members (id)
);

CREATE TABLE test_cases (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    code text,
    title text NOT NULL,
    project_id uuid REFERENCES projects (id) ON DELETE SET NULL,
    stream text,
    type text,
    priority text,
    status text,
    last_result text,
    assignee_name text,
    linked_task_id uuid REFERENCES tasks (id) ON DELETE SET NULL,
    steps text,
    expected text,
    description text,
    preconditions text,
    test_data text,
    actual text,
    author_name text,
    updated_date timestamptz,
    steps_done jsonb DEFAULT '[]'::jsonb,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id),
    assignee_id uuid REFERENCES team_members (id)
);

CREATE TABLE defects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    title text NOT NULL,
    project_id uuid REFERENCES projects (id) ON DELETE SET NULL,
    severity text,
    status text,
    stream text,
    assignee_name text,
    test_case_code text,
    attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
    linked_task_id uuid REFERENCES tasks (id) ON DELETE SET NULL,
    build text,
    environment text,
    description text,
    steps text,
    expected text,
    actual text,
    preconditions text,
    test_data text,
    report text,
    author_name text,
    updated_date timestamptz,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id),
    assignee_id uuid REFERENCES team_members (id)
);

CREATE TABLE test_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    name text NOT NULL,
    project_id uuid REFERENCES projects (id) ON DELETE SET NULL,
    build text,
    environment text,
    status text,
    total integer,
    passed integer,
    failed integer,
    skipped integer,
    duration text,
    started_at timestamptz,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id),
    CONSTRAINT test_runs_counts_check CHECK (
        coalesce(total, 0) >= 0
        AND coalesce(passed, 0) >= 0
        AND coalesce(failed, 0) >= 0
        AND coalesce(skipped, 0) >= 0
        AND coalesce(passed, 0)::bigint + coalesce(failed, 0)::bigint + coalesce(skipped, 0)::bigint <= coalesce(total, 0)::bigint
        AND (
            status IS DISTINCT FROM 'passed'
            OR (
                coalesce(total, 0) > 0
                AND coalesce(failed, 0) = 0
                AND coalesce(passed, 0)::bigint + coalesce(skipped, 0)::bigint = total::bigint
            )
        )
    )
);

CREATE TABLE releases (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    version text,
    name text NOT NULL,
    project_id uuid REFERENCES projects (id) ON DELETE SET NULL,
    status text,
    readiness integer,
    environment text,
    target_date date,
    deployed_at timestamptz,
    gate_checks jsonb DEFAULT '[]'::jsonb,
    ci_job text NOT NULL DEFAULT '',
    deploy_job text NOT NULL DEFAULT '',
    rollback_job text NOT NULL DEFAULT '',
    notes text,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE release_gate_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    release_id uuid NOT NULL REFERENCES releases (id) ON DELETE CASCADE,
    user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    version text,
    status text NOT NULL CHECK (status IN ('passed', 'failed')),
    checks jsonb NOT NULL DEFAULT '{}'::jsonb,
    reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
    readiness integer NOT NULL DEFAULT 0 CHECK (readiness BETWEEN 0 AND 100),
    created_at timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE release_approvals (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    release_id uuid NOT NULL REFERENCES releases (id) ON DELETE CASCADE,
    user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    environment text NOT NULL,
    status text NOT NULL CHECK (status IN ('approved', 'rejected', 'pending')),
    note text,
    version text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE release_deployments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    release_id uuid NOT NULL REFERENCES releases (id) ON DELETE CASCADE,
    user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    environment text NOT NULL,
    status text NOT NULL CHECK (status IN ('pending', 'running', 'succeeded', 'failed', 'cancelled', 'rolled_back')),
    external_job_id text,
    action text NOT NULL DEFAULT 'deploy' CHECK (action IN ('deploy', 'rollback')),
    target_version text NOT NULL DEFAULT '',
    job_name text NOT NULL DEFAULT '',
    config_version text NOT NULL DEFAULT '',
    idempotency_key text,
    error text,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    action text NOT NULL,
    entity text,
    entity_id uuid,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE documents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    title text NOT NULL,
    type text,
    status text,
    version text,
    owner_name text,
    project_id uuid REFERENCES projects (id) ON DELETE SET NULL,
    summary text,
    content text,
    attachments jsonb DEFAULT '[]'::jsonb,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id),
    owner_id uuid REFERENCES team_members (id)
);

CREATE TABLE integration_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    source text,
    type text,
    status text,
    message text,
    topic text,
    project_name text,
    payload jsonb DEFAULT '{}'::jsonb,
    occurred_at timestamptz,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE meeting_participants (
    meeting_id uuid NOT NULL REFERENCES meetings (id) ON DELETE CASCADE,
    member_id uuid NOT NULL REFERENCES team_members (id) ON DELETE CASCADE,
    PRIMARY KEY (meeting_id, member_id),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE project_members (
    project_id uuid NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    member_id uuid NOT NULL REFERENCES team_members (id) ON DELETE CASCADE,
    project_role text NOT NULL DEFAULT 'member',
    stream text,
    created_date timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (project_id, member_id),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE task_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    task_id uuid NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    body text NOT NULL,
    created_date timestamptz NOT NULL DEFAULT now(),
    updated_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE task_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    task_id uuid NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    action text NOT NULL,
    from_value text,
    to_value text,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE task_worklog (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    task_id uuid NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    hours numeric(8, 2) NOT NULL CHECK (hours >= 0),
    note text NOT NULL,
    work_date date NOT NULL DEFAULT CURRENT_DATE,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE defect_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    defect_id uuid NOT NULL REFERENCES defects (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    body text NOT NULL,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE defect_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    defect_id uuid NOT NULL REFERENCES defects (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    action text NOT NULL,
    from_value text,
    to_value text,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE release_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    release_id uuid NOT NULL REFERENCES releases (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    body text NOT NULL,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE release_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    release_id uuid NOT NULL REFERENCES releases (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    action text NOT NULL,
    from_value text,
    to_value text,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE release_worklog (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    release_id uuid NOT NULL REFERENCES releases (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    hours numeric(8, 2) NOT NULL CHECK (hours >= 0),
    note text NOT NULL,
    work_date date NOT NULL DEFAULT CURRENT_DATE,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE code_files (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id uuid REFERENCES projects (id) ON DELETE CASCADE,
    task_id uuid REFERENCES tasks (id) ON DELETE SET NULL,
    stream text NOT NULL,
    path text NOT NULL,
    language text,
    branch text,
    status text,
    lines integer,
    content text,
    created_date timestamptz NOT NULL DEFAULT now(),
    updated_date timestamptz NOT NULL DEFAULT now(),
    UNIQUE (project_id, path, branch),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE file_attachments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id uuid REFERENCES projects (id) ON DELETE CASCADE,
    task_id uuid REFERENCES tasks (id) ON DELETE CASCADE,
    defect_id uuid REFERENCES defects (id) ON DELETE CASCADE,
    release_id uuid REFERENCES releases (id) ON DELETE CASCADE,
    document_id uuid REFERENCES documents (id) ON DELETE CASCADE,
    uploaded_by uuid REFERENCES team_members (id) ON DELETE SET NULL,
    name text NOT NULL,
    file_uri text NOT NULL,
    mime text,
    size_bytes bigint,
    created_date timestamptz NOT NULL DEFAULT now(),
    CHECK (num_nonnulls (project_id, task_id, defect_id, release_id, document_id) = 1),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE integration_configs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    integration_key text NOT NULL,
    base_url text NOT NULL DEFAULT '',
    enabled boolean NOT NULL DEFAULT FALSE,
    status text NOT NULL DEFAULT 'disconnected',
    last_checked_at timestamptz,
    last_error text,
    updated_date timestamptz NOT NULL DEFAULT now(),
    username text NOT NULL DEFAULT '',
    token text NOT NULL DEFAULT '',
    webhook_secret text NOT NULL DEFAULT '',
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE sprints (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id uuid REFERENCES projects (id) ON DELETE CASCADE,
    name text NOT NULL,
    status text NOT NULL DEFAULT 'planning',
    goal text,
    start_date date,
    end_date date,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE task_links (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    task_id uuid NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    linked_task_id uuid NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    link_type text NOT NULL,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    type text,
    title text NOT NULL,
    body text,
    href text,
    read boolean NOT NULL DEFAULT FALSE,
    user_id uuid REFERENCES users (id) ON DELETE CASCADE,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE team_checkins (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    member_id uuid REFERENCES team_members (id) ON DELETE CASCADE,
    member_name text NOT NULL,
    load integer,
    progress integer,
    state text,
    current_task text,
    note text,
    daily_rating integer,
    daily_comment text,
    checkin_date date,
    created_at timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE project_invites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    project_id uuid NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    project_name text,
    email text NOT NULL,
    project_role text NOT NULL DEFAULT 'Участник проекта',
    token text NOT NULL UNIQUE,
    status text NOT NULL DEFAULT 'pending',
    expires_at timestamptz NOT NULL,
    accepted_by text,
    accepted_at timestamptz,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE access_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    requester_id text,
    requester_name text NOT NULL,
    type text NOT NULL DEFAULT 'access',
    resource text,
    recipient_email text,
    subject text,
    message text,
    status text NOT NULL DEFAULT 'pending',
    approver_role text NOT NULL DEFAULT 'team_lead',
    decision_note text,
    created_at timestamptz NOT NULL DEFAULT now(),
    decided_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE test_case_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    test_case_id uuid NOT NULL REFERENCES test_cases (id) ON DELETE CASCADE,
    author_id uuid REFERENCES team_members (id) ON DELETE SET NULL,
    author_name text NOT NULL,
    body text NOT NULL,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE services (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    name text NOT NULL,
    stream text NOT NULL,
    kind text NOT NULL DEFAULT 'service',
    owner_name text,
    team text,
    status text NOT NULL DEFAULT 'healthy',
    version text,
    url text,
    description text,
    meta jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_date timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id),
    owner_id uuid REFERENCES team_members (id)
);

CREATE TABLE virtual_machines (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    name text NOT NULL,
    host text NOT NULL,
    port integer NOT NULL DEFAULT 22 CHECK (port BETWEEN 1 AND 65535),
    username text NOT NULL,
    auth_type text NOT NULL DEFAULT 'agent' CHECK (auth_type IN ('agent', 'password', 'private_key')),
    environment text NOT NULL DEFAULT 'staging' CHECK (environment IN ('development', 'staging', 'production')),
    status text NOT NULL DEFAULT 'not_configured' CHECK (status IN ('not_configured', 'stopped', 'starting', 'running', 'stopping', 'failed', 'unknown')),
    startup_command text,
    stop_command text,
    restart_command text,
    health_command text,
    desktop_url text,
    last_error text,
    last_checked_at timestamptz,
    created_by uuid REFERENCES users (id) ON DELETE SET NULL,
    created_date timestamptz NOT NULL DEFAULT now(),
    updated_date timestamptz NOT NULL DEFAULT now(),
    cpu_cores integer NOT NULL DEFAULT 2 CHECK (cpu_cores BETWEEN 1 AND 64),
    memory_mb integer NOT NULL DEFAULT 2048 CHECK (memory_mb BETWEEN 256 AND 262144),
    disk_gb integer NOT NULL DEFAULT 20 CHECK (disk_gb BETWEEN 1 AND 4096),
    os_image text,
    display text NOT NULL DEFAULT 'std' CHECK (display IN ('std', 'virtio', 'cirrus', 'qxl')),
    network text NOT NULL DEFAULT 'nat' CHECK (network IN ('nat', 'none')),
    acceleration text NOT NULL DEFAULT 'tcg' CHECK (acceleration IN ('tcg', 'kvm')),
    boot_from text NOT NULL DEFAULT 'iso' CHECK (boot_from IN ('iso', 'disk')),
    iso_url text,
    archived_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE db_migrations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    version text NOT NULL,
    title text NOT NULL,
    status text NOT NULL DEFAULT 'pending',
    author_name text,
    applied_at timestamptz,
    duration_ms integer,
    sql_up text,
    sql_down text,
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE user_profiles (
    user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    photo_uri text,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE uploaded_files (
    file_uri text PRIMARY KEY,
    user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    name text NOT NULL,
    mime text NOT NULL,
    size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
    created_date timestamptz NOT NULL DEFAULT now(),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE notification_states (
    notification_id uuid NOT NULL REFERENCES notifications (id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    read boolean NOT NULL DEFAULT FALSE,
    hidden boolean NOT NULL DEFAULT FALSE,
    PRIMARY KEY (notification_id, user_id),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE background_jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('integration.check', 'integration.sync', 'report.tasks')),
    queue text NOT NULL CHECK (queue IN ('light', 'heavy')),
    payload jsonb NOT NULL,
    idempotency_key text NOT NULL CHECK (length(idempotency_key) BETWEEN 1 AND 128),
    status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'retry', 'succeeded', 'failed')),
    attempts integer NOT NULL DEFAULT 0,
    generation integer NOT NULL DEFAULT 0,
    lease_token uuid,
    lease_until timestamptz,
    result jsonb,
    progress jsonb NOT NULL DEFAULT '{}'::jsonb,
    error_code text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE job_outbox (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_id uuid NOT NULL REFERENCES background_jobs (id) ON DELETE CASCADE,
    generation integer NOT NULL,
    destination text NOT NULL CHECK (destination IN ('light', 'heavy', 'dead')),
    available_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    UNIQUE (job_id, generation, destination),
    workspace_id uuid NOT NULL DEFAULT nullif(current_setting('gdf.workspace_id', true), '')::uuid REFERENCES workspaces (id)
);

CREATE TABLE workspace_members (
    workspace_id uuid NOT NULL REFERENCES workspaces (id),
    user_id uuid NOT NULL REFERENCES users (id),
    role text NOT NULL CHECK (ROLE IN ('owner', 'admin', 'member')),
    professional_role text REFERENCES roles (name),
    member_id uuid NOT NULL REFERENCES team_members (id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id),
    UNIQUE (workspace_id, member_id)
);

CREATE TABLE workspace_invites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
    workspace_id uuid NOT NULL REFERENCES workspaces (id),
    email text NOT NULL,
    role text NOT NULL CHECK (ROLE IN ('admin', 'member')),
    professional_role text REFERENCES roles (name),
    project_id uuid REFERENCES projects (id),
    project_role text NOT NULL DEFAULT 'member',
    token_hash text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
    created_by uuid REFERENCES users (id),
    accepted_by uuid REFERENCES users (id),
    accepted_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE deployment_limits (
    name text PRIMARY KEY,
    value bigint NOT NULL CHECK (value > 0)
);

CREATE TABLE resource_leases (
    id uuid PRIMARY KEY,
    workspace_id uuid NOT NULL REFERENCES workspaces (id),
    user_id uuid NOT NULL REFERENCES users (id),
    kind text NOT NULL CHECK (kind IN ('upload', 'terminal')),
    bytes bigint NOT NULL DEFAULT 0 CHECK (bytes >= 0),
    expires_at timestamptz NOT NULL
);

CREATE TABLE webhook_receipts (
    workspace_id uuid NOT NULL REFERENCES workspaces (id),
    provider text NOT NULL,
    event_id text NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, provider, event_id)
);

CREATE TABLE terminal_tickets (
    token_hash text PRIMARY KEY,
    workspace_id uuid NOT NULL REFERENCES workspaces (id),
    user_id uuid NOT NULL REFERENCES users (id),
    vm_id uuid NOT NULL REFERENCES virtual_machines (id) ON DELETE CASCADE,
    auth_version bigint NOT NULL,
    expires_at timestamptz NOT NULL
);

CREATE TABLE job_dead_letters (
    message_id text NOT NULL,
    generation integer NOT NULL,
    body jsonb NOT NULL,
    archived_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (message_id, generation)
);

ALTER TABLE users
    ADD CONSTRAINT users_member_fkey FOREIGN KEY (member_id) REFERENCES team_members (id) ON DELETE SET NULL;

ALTER TABLE users
    ADD CONSTRAINT users_active_workspace_id_fkey FOREIGN KEY (active_workspace_id) REFERENCES workspaces (id);

CREATE UNIQUE INDEX idx_roles_default ON roles(is_default) WHERE is_default;
CREATE INDEX idx_password_reset_tokens_active ON password_reset_tokens(token_hash,expires_at) WHERE used_at IS NULL;
CREATE INDEX idx_release_gate_runs_release ON release_gate_runs(release_id,created_at DESC);
CREATE INDEX idx_release_deployments_release ON release_deployments(release_id,started_at DESC);
CREATE INDEX idx_users_member ON users(member_id);
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_name);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_defects_project ON defects(project_id);
CREATE INDEX idx_defects_assignee ON defects(assignee_name);
CREATE INDEX idx_test_cases_project ON test_cases(project_id);
CREATE INDEX idx_releases_project ON releases(project_id);
CREATE INDEX idx_meetings_date ON meetings(date);
CREATE INDEX idx_team_members_stream ON team_members(stream);
CREATE INDEX idx_events_occurred_at ON integration_events(occurred_at DESC);
CREATE INDEX idx_project_members_member ON project_members(member_id);
CREATE INDEX idx_task_comments_task ON task_comments(task_id,created_date DESC);
CREATE INDEX idx_task_history_task ON task_history(task_id,created_date DESC);
CREATE INDEX idx_defect_comments_defect ON defect_comments(defect_id,created_date DESC);
CREATE INDEX idx_release_comments_release ON release_comments(release_id,created_date DESC);
CREATE INDEX idx_code_files_project ON code_files(project_id);
CREATE INDEX idx_code_files_stream ON code_files(stream);
CREATE INDEX idx_file_attachments_project ON file_attachments(project_id);
CREATE INDEX idx_access_requests_status ON access_requests(status,created_at DESC);
CREATE INDEX idx_project_invites_token ON project_invites(token);
CREATE INDEX idx_team_checkins_member ON team_checkins(member_id,created_at DESC);
CREATE INDEX idx_sprints_project ON sprints(project_id);
CREATE INDEX idx_task_links_task ON task_links(task_id);
CREATE INDEX idx_notifications_created ON notifications(created_date DESC);
CREATE INDEX idx_test_case_comments_case ON test_case_comments(test_case_id);
CREATE INDEX idx_virtual_machines_status ON virtual_machines(status);
CREATE INDEX idx_uploaded_files_user ON uploaded_files(user_id);
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_jobs_owner ON background_jobs(user_id,created_at DESC);
CREATE INDEX idx_jobs_active ON background_jobs(status,lease_until) WHERE status IN ('queued', 'running', 'retry');
CREATE INDEX idx_job_outbox_pending ON job_outbox(available_at,id) WHERE published_at IS NULL;
CREATE INDEX idx_workspace_members_user ON workspace_members(user_id,workspace_id);
CREATE INDEX idx_workspace_invites_scope ON workspace_invites(workspace_id,status,expires_at);
CREATE INDEX resource_leases_scope ON resource_leases(workspace_id,kind,expires_at);
CREATE INDEX idx_projects_workspace ON projects(workspace_id);
CREATE INDEX idx_team_members_workspace ON team_members(workspace_id);
CREATE INDEX idx_meetings_workspace ON meetings(workspace_id);
CREATE INDEX idx_tasks_workspace ON tasks(workspace_id);
CREATE INDEX idx_test_cases_workspace ON test_cases(workspace_id);
CREATE INDEX idx_defects_workspace ON defects(workspace_id);
CREATE INDEX idx_test_runs_workspace ON test_runs(workspace_id);
CREATE INDEX idx_releases_workspace ON releases(workspace_id);
CREATE INDEX idx_release_gate_runs_workspace ON release_gate_runs(workspace_id);
CREATE INDEX idx_release_approvals_workspace ON release_approvals(workspace_id);
CREATE INDEX idx_release_deployments_workspace ON release_deployments(workspace_id);
CREATE INDEX idx_audit_logs_workspace ON audit_logs(workspace_id);
CREATE INDEX idx_documents_workspace ON documents(workspace_id);
CREATE INDEX idx_integration_events_workspace ON integration_events(workspace_id);
CREATE INDEX idx_meeting_participants_workspace ON meeting_participants(workspace_id);
CREATE INDEX idx_project_members_workspace ON project_members(workspace_id);
CREATE INDEX idx_task_comments_workspace ON task_comments(workspace_id);
CREATE INDEX idx_task_history_workspace ON task_history(workspace_id);
CREATE INDEX idx_task_worklog_workspace ON task_worklog(workspace_id);
CREATE INDEX idx_defect_comments_workspace ON defect_comments(workspace_id);
CREATE INDEX idx_defect_history_workspace ON defect_history(workspace_id);
CREATE INDEX idx_release_comments_workspace ON release_comments(workspace_id);
CREATE INDEX idx_release_history_workspace ON release_history(workspace_id);
CREATE INDEX idx_release_worklog_workspace ON release_worklog(workspace_id);
CREATE INDEX idx_code_files_workspace ON code_files(workspace_id);
CREATE INDEX idx_file_attachments_workspace ON file_attachments(workspace_id);
CREATE INDEX idx_integration_configs_workspace ON integration_configs(workspace_id);
CREATE INDEX idx_sprints_workspace ON sprints(workspace_id);
CREATE INDEX idx_task_links_workspace ON task_links(workspace_id);
CREATE INDEX idx_notifications_workspace ON notifications(workspace_id);
CREATE INDEX idx_team_checkins_workspace ON team_checkins(workspace_id);
CREATE INDEX idx_project_invites_workspace ON project_invites(workspace_id);
CREATE INDEX idx_access_requests_workspace ON access_requests(workspace_id);
CREATE INDEX idx_test_case_comments_workspace ON test_case_comments(workspace_id);
CREATE INDEX idx_services_workspace ON services(workspace_id);
CREATE INDEX idx_virtual_machines_workspace ON virtual_machines(workspace_id);
CREATE INDEX idx_db_migrations_workspace ON db_migrations(workspace_id);
CREATE INDEX idx_uploaded_files_workspace ON uploaded_files(workspace_id);
CREATE INDEX idx_notification_states_workspace ON notification_states(workspace_id);
CREATE INDEX idx_background_jobs_workspace ON background_jobs(workspace_id);
CREATE INDEX idx_job_outbox_workspace ON job_outbox(workspace_id);
CREATE INDEX tasks_assignee_id_idx ON tasks(workspace_id,assignee_id);
CREATE INDEX defects_assignee_id_idx ON defects(workspace_id,assignee_id);
CREATE INDEX test_cases_assignee_id_idx ON test_cases(workspace_id,assignee_id);
CREATE INDEX documents_owner_id_idx ON documents(workspace_id,owner_id);
CREATE INDEX projects_owner_id_idx ON projects(workspace_id,owner_id);
CREATE INDEX services_owner_id_idx ON services(workspace_id,owner_id);
CREATE UNIQUE INDEX integration_configs_workspace_key ON integration_configs(workspace_id,integration_key);
CREATE UNIQUE INDEX services_workspace_name ON services(workspace_id,stream,name);
CREATE UNIQUE INDEX migrations_workspace_version ON db_migrations(workspace_id,version);
CREATE UNIQUE INDEX jobs_workspace_idempotency ON background_jobs(workspace_id,user_id,idempotency_key);
CREATE UNIQUE INDEX release_deployment_idempotency ON release_deployments(workspace_id,release_id,idempotency_key) WHERE idempotency_key IS NOT NULL;