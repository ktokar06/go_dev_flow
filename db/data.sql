BEGIN;

INSERT INTO roles (name, stream, is_default)
VALUES
    ('admin', NULL, FALSE),
    ('team_lead', NULL, FALSE),
    ('frontend', 'frontend', TRUE),
    ('backend', 'backend', FALSE),
    ('devops', 'devops', FALSE),
    ('dba', 'database', FALSE),
    ('qa', 'qa', FALSE)
ON CONFLICT (name)
    DO NOTHING;

INSERT INTO role_permissions (role, permission)
VALUES
    ('admin', '*'),
    ('team_lead', 'read.project-invites'),
    ('team_lead', 'access-requests.approve'),
    ('team_lead', 'team-direction.manage'),
    ('team_lead', 'reports.tasks.all'),
    ('team_lead', 'integrations.configure'),
    ('team_lead', 'integrations.access'),
    ('team_lead', 'releases.quality-gate'),
    ('team_lead', 'releases.deploy'),
    ('team_lead', 'virtual-machines.manage'),
    ('devops', 'integrations.configure'),
    ('devops', 'integrations.access'),
    ('devops', 'releases.quality-gate'),
    ('devops', 'releases.deploy'),
    ('devops', 'virtual-machines.manage'),
    ('backend', 'integrations.access'),
    ('qa', 'releases.quality-gate'),
    ('qa', 'scope.assignee')
ON CONFLICT
    DO NOTHING;

INSERT INTO role_permissions (role, permission)
SELECT
    ROLE,
    'write.' || entity
FROM (
    VALUES ('team_lead', 'projects'),
        ('team_lead', 'project-members'),
        ('team_lead', 'project-invites'),
        ('team_lead', 'sprints'),
        ('team_lead', 'tasks'),
        ('team_lead', 'task-comments'),
        ('team_lead', 'task-history'),
        ('team_lead', 'task-worklog'),
        ('team_lead', 'task-links'),
        ('team_lead', 'test-cases'),
        ('team_lead', 'test-runs'),
        ('team_lead', 'defects'),
        ('team_lead', 'defect-comments'),
        ('team_lead', 'defect-history'),
        ('team_lead', 'test-case-comments'),
        ('team_lead', 'releases'),
        ('team_lead', 'release-comments'),
        ('team_lead', 'release-history'),
        ('team_lead', 'release-worklog'),
        ('team_lead', 'code-files'),
        ('team_lead', 'documents'),
        ('team_lead', 'file-attachments'),
        ('team_lead', 'meetings'),
        ('team_lead', 'access-requests'),
        ('team_lead', 'notifications'),
        ('team_lead', 'team-checkins'),
        ('team_lead', 'integration-events'),
        ('team_lead', 'services'),
        ('team_lead', 'db-migrations'),
        ('team_lead', 'virtual-machines'),
        ('frontend', 'integration-events'),
        ('frontend', 'tasks'),
        ('frontend', 'task-comments'),
        ('frontend', 'task-history'),
        ('frontend', 'task-worklog'),
        ('frontend', 'task-links'),
        ('frontend', 'defects'),
        ('frontend', 'defect-comments'),
        ('frontend', 'code-files'),
        ('frontend', 'documents'),
        ('frontend', 'file-attachments'),
        ('frontend', 'meetings'),
        ('frontend', 'access-requests'),
        ('frontend', 'notifications'),
        ('frontend', 'team-checkins'),
        ('frontend', 'test-cases'),
        ('frontend', 'test-runs'),
        ('frontend', 'defect-history'),
        ('frontend', 'services'),
        ('backend', 'integration-events'),
        ('backend', 'tasks'),
        ('backend', 'task-comments'),
        ('backend', 'task-history'),
        ('backend', 'task-worklog'),
        ('backend', 'task-links'),
        ('backend', 'defects'),
        ('backend', 'defect-comments'),
        ('backend', 'code-files'),
        ('backend', 'documents'),
        ('backend', 'file-attachments'),
        ('backend', 'meetings'),
        ('backend', 'access-requests'),
        ('backend', 'notifications'),
        ('backend', 'team-checkins'),
        ('backend', 'test-cases'),
        ('backend', 'test-runs'),
        ('backend', 'defect-history'),
        ('backend', 'services'),
        ('qa', 'documents'),
        ('qa', 'tasks'),
        ('qa', 'test-cases'),
        ('qa', 'test-runs'),
        ('qa', 'defects'),
        ('qa', 'defect-comments'),
        ('qa', 'defect-history'),
        ('qa', 'test-case-comments'),
        ('qa', 'task-comments'),
        ('qa', 'task-history'),
        ('qa', 'task-worklog'),
        ('qa', 'file-attachments'),
        ('qa', 'meetings'),
        ('qa', 'access-requests'),
        ('qa', 'notifications'),
        ('qa', 'team-checkins'),
        ('devops', 'tasks'),
        ('devops', 'task-comments'),
        ('devops', 'task-history'),
        ('devops', 'task-worklog'),
        ('devops', 'releases'),
        ('devops', 'release-comments'),
        ('devops', 'release-history'),
        ('devops', 'release-worklog'),
        ('devops', 'integration-events'),
        ('devops', 'code-files'),
        ('devops', 'documents'),
        ('devops', 'file-attachments'),
        ('devops', 'meetings'),
        ('devops', 'access-requests'),
        ('devops', 'notifications'),
        ('devops', 'team-checkins'),
        ('devops', 'test-cases'),
        ('devops', 'test-runs'),
        ('devops', 'defects'),
        ('devops', 'defect-comments'),
        ('devops', 'defect-history'),
        ('devops', 'services'),
        ('devops', 'virtual-machines'),
        ('dba', 'tasks'),
        ('dba', 'task-comments'),
        ('dba', 'task-history'),
        ('dba', 'task-worklog'),
        ('dba', 'task-links'),
        ('dba', 'code-files'),
        ('dba', 'documents'),
        ('dba', 'file-attachments'),
        ('dba', 'test-cases'),
        ('dba', 'test-runs'),
        ('dba', 'test-case-comments'),
        ('dba', 'defects'),
        ('dba', 'defect-comments'),
        ('dba', 'defect-history'),
        ('dba', 'integration-events'),
        ('dba', 'meetings'),
        ('dba', 'access-requests'),
        ('dba', 'notifications'),
        ('dba', 'team-checkins'),
        ('dba', 'db-migrations'),
        ('dba', 'services')) AS entries (ROLE, entity)
ON CONFLICT
    DO NOTHING;

INSERT INTO roles (name, is_default)
    VALUES ('user', FALSE)
ON CONFLICT
    DO NOTHING;

INSERT INTO workspaces (id, type, name)
    VALUES ('00000000-0000-4000-8000-000000000001', 'company', 'GoDevFlow')
ON CONFLICT
    DO NOTHING;

INSERT INTO deployment_limits (name, value)
VALUES
    ('companies_per_user', 10),
    ('upload_bytes', 1073741824),
    ('upload_files', 1000),
    ('terminals_per_user', 3),
    ('terminals_per_workspace', 10)
ON CONFLICT
    DO NOTHING;

INSERT INTO deployment_limits (name, value)
VALUES
    ('jobs_retention_days', 30),
    ('outbox_retention_days', 7),
    ('dlq_retention_days', 90)
ON CONFLICT
    DO NOTHING;

INSERT INTO projects (id, workspace_id, key, name, methodology, project_type, status)
VALUES
    ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'INV', 'Инвестиции', 'scrum', 'product', 'active'),
    ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001', 'INS', 'Страхование', 'kanban', 'product', 'active')
ON CONFLICT (id) DO NOTHING;

COMMIT;