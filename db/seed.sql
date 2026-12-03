BEGIN;

INSERT INTO roles (name, stream, is_default)
VALUES
	('admin', NULL, FALSE),
	('team_lead', NULL, FALSE),
	('frontend', 'frontend', TRUE),
	('backend', 'backend', FALSE),
	('fullstack', NULL, FALSE),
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

INSERT INTO deployment_limits (name, value)
VALUES
	('companies_per_user', 10),
	('upload_bytes', 1073741824),
	('upload_files', 1000),
	('terminals_per_user', 3),
	('terminals_per_workspace', 10)
ON CONFLICT
	DO NOTHING;

-- Демонстрационные аккаунты. Общий пароль: Demo-GoDevFlow-2026!
-- Адреса example.test предназначены только для локальной демонстрации.
INSERT INTO users (id, email, full_name, password_hash, role)
SELECT id::uuid, email, name, crypt('Demo-GoDevFlow-2026!', gen_salt('bf', 10)), 'user'
FROM (VALUES
	('10000000-0000-4000-8000-000000000001', 'owner@example.test', 'Алексей Волков'),
	('10000000-0000-4000-8000-000000000002', 'frontend@example.test', 'Мария Соколова'),
	('10000000-0000-4000-8000-000000000003', 'backend@example.test', 'Дмитрий Орлов'),
	('10000000-0000-4000-8000-000000000004', 'qa@example.test', 'Анна Морозова'),
	('10000000-0000-4000-8000-000000000005', 'devops@example.test', 'Илья Кузнецов'),
	('10000000-0000-4000-8000-000000000006', 'personal@example.test', 'Никита Лебедев')
) AS demo(id, email, name)
ON CONFLICT DO NOTHING;

INSERT INTO workspaces (id, type, name, personal_owner_id, created_by)
VALUES
	('00000000-0000-4000-8000-000000000001', 'company', 'Север · продуктовая команда', NULL, '10000000-0000-4000-8000-000000000001'),
	('00000000-0000-4000-8000-000000000002', 'personal', 'Никита · личные проекты', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000006')
ON CONFLICT DO NOTHING;

INSERT INTO team_members (id, workspace_id, name, email, company, team, role, stream, specialty, seniority, state, capacity_hours)
SELECT ('30000000-0000-4000-8000-' || right(u.id::text, 12))::uuid,
	CASE WHEN demo.profession = 'fullstack' THEN '00000000-0000-4000-8000-000000000002'::uuid ELSE '00000000-0000-4000-8000-000000000001'::uuid END,
	u.full_name, u.email,
	CASE WHEN demo.profession = 'fullstack' THEN 'Личный проект' ELSE 'Север' END,
	CASE WHEN demo.profession = 'fullstack' THEN 'Самостоятельная разработка' ELSE 'Клиентский портал' END,
	demo.profession, r.stream, demo.specialty, 'middle', 'focus', 40
FROM (VALUES
	('owner@example.test', 'team_lead', 'Планирование и архитектура'),
	('frontend@example.test', 'frontend', 'React и доступность интерфейса'),
	('backend@example.test', 'backend', 'Go и PostgreSQL'),
	('qa@example.test', 'qa', 'Функциональное и API-тестирование'),
	('devops@example.test', 'devops', 'Сборка и доставка приложения'),
	('personal@example.test', 'fullstack', 'Разработка личного приложения')
) AS demo(email, profession, specialty)
JOIN users u ON u.email = demo.email AND u.id::text LIKE '10000000-0000-4000-8000-%'
JOIN roles r ON r.name = demo.profession
ON CONFLICT DO NOTHING;

INSERT INTO workspace_members (workspace_id, user_id, member_id, role, professional_role, professional_roles)
SELECT m.workspace_id, u.id, m.id,
	CASE WHEN m.role IN ('team_lead', 'fullstack') THEN 'owner' ELSE 'member' END,
	m.role, jsonb_build_array(m.role)
FROM team_members m JOIN users u ON u.email = m.email
WHERE m.id::text LIKE '30000000-0000-4000-8000-%'
ON CONFLICT DO NOTHING;

UPDATE users u SET active_workspace_id = m.workspace_id
FROM workspace_members m
WHERE m.user_id = u.id AND u.id::text LIKE '10000000-0000-4000-8000-%' AND u.active_workspace_id IS NULL;

INSERT INTO projects (id, workspace_id, key, name, methodology, project_type, status, owner_id, team_size, description, workflow, start_date, target_date)
VALUES
	('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'PORTAL', 'Клиентский портал «Север»', 'scrum', 'product', 'active', '30000000-0000-4000-8000-000000000001', 5,
	'Личный кабинет клиентов сервисной компании: создание заявок, отслеживание статуса и переписка со специалистом. Цель первой версии - заменить обращения по почте прозрачным процессом обработки.',
	'Двухнедельные спринты. Задача проходит разработку, ревью и проверку QA. Готовность: выполнены критерии приёмки, обновлена документация, нет блокирующих дефектов.', current_date - 14, current_date + 28),
	('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000002', 'BUDGET', 'Мой бюджет', 'kanban', 'product', 'active', '30000000-0000-4000-8000-000000000006', 1,
	'Личное приложение для учёта расходов и планирования бюджета. Первая версия: категории, ручной ввод операций и месячный отчёт без подключения банков.',
	'Kanban: не более двух задач одновременно в работе. Каждая задача заканчивается ручной проверкой и обновлением заметок проекта.', current_date - 7, current_date + 21)
ON CONFLICT DO NOTHING;

INSERT INTO project_members (project_id, member_id, workspace_id, project_role, stream)
SELECT p.id, m.id, m.workspace_id, CASE WHEN m.role IN ('team_lead', 'fullstack') THEN 'lead' WHEN m.role = 'qa' THEN 'reviewer' ELSE 'member' END, m.stream
FROM team_members m JOIN projects p ON p.workspace_id = m.workspace_id
WHERE m.id::text LIKE '30000000-0000-4000-8000-%' AND p.id IN ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102')
ON CONFLICT DO NOTHING;

INSERT INTO documents (id, workspace_id, project_id, title, type, status, version, owner_id, summary, content)
VALUES
	('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Требования к клиентскому порталу', 'requirements', 'approved', '1.0', '30000000-0000-4000-8000-000000000001', 'Границы MVP, роли и критерии приёмки первой версии.',
$doc$# Цель
Клиент создаёт обращение и видит его состояние без звонка оператору.

## Роли
- Клиент: создаёт и просматривает только свои обращения.
- Специалист: отвечает на назначенные обращения.
- Руководитель: распределяет обращения и контролирует сроки.

## Первая версия
1. Создание заявки с темой, описанием и категорией.
2. Список заявок с фильтрами по статусу и дате.
3. История ответов и смены статуса.

## Критерии приёмки
- Пустые тема и описание не принимаются; ошибка показана рядом с полем.
- Повторное нажатие отправки не создаёт дубликат.
- Клиент не может прочитать чужую заявку по прямой ссылке.
- Формой можно пользоваться с клавиатуры и на экране шириной 390 px.

## Вне MVP
Оплата, чат в реальном времени и мобильное приложение.$doc$),
	('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'ADR-001: архитектура портала', 'adr', 'approved', '1.0', '30000000-0000-4000-8000-000000000003', 'React, Go API и PostgreSQL в одном развёртывании.',
$doc$# Контекст
Команда из пяти человек выпускает MVP с единым циклом релизов. Независимое масштабирование сервисов пока не требуется.

## Решение
React отвечает за интерфейс. Go API проверяет входные данные, права и выполняет бизнес-операции. PostgreSQL хранит пользователей, заявки и комментарии. API разделён на HTTP-обработчики, сервисы и слой хранения.

## Данные и доступ
Заявка связана с клиентом и назначенным специалистом. Проверка доступа выполняется при каждом чтении и изменении. Изменение заявки и запись истории сохраняются в одной транзакции.

## Последствия
Проще локальная разработка и диагностика. Общая БД требует согласованного изменения схемы. Выделение сервисов обсуждается после измерения нагрузки.$doc$),
	('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Контракт API заявок', 'api', 'in_review', '0.2', '30000000-0000-4000-8000-000000000003', 'Проектируемые endpoints клиентского портала; не API GoDevFlow.',
$doc$# API клиентского портала
Это контракт разрабатываемого продукта, а не адреса текущего GoDevFlow.

## POST /api/requests
Тело: title (1–160 символов), description (1–10000 символов), category.
Клиент определяется по сессии, поле client_id из тела не принимается.
Ответ 201: id, title, status=new, created_at.

## GET /api/requests
Параметры: page, page_size (до 100), status. Ответ: items, total, page.
Клиент получает только свои записи.

## POST /api/requests/{id}/comments
Тело: body (1–10000 символов). Ответ 201 с созданным комментарием.

## Ошибки
400 - неверный формат; 401 - нет сессии; 403 - действие запрещено; 404 - запись недоступна; 422 - ошибка поля.
Формат: code, message, fields. Внутренние ошибки БД в ответ не включаются.$doc$),
	('50000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'План проверки MVP', 'test_plan', 'draft', '0.1', '30000000-0000-4000-8000-000000000004', 'Основные сценарии, права доступа и условия выпуска.',
$doc$# Подготовка
Использовать отдельное тестовое окружение, двух клиентов и одного специалиста. Перед проверкой создать по одной заявке для каждого клиента.

## Сценарии
1. Создать заявку, открыть её по номеру, проверить сохранённые поля.
2. Отправить пустую форму: ошибок API 500 и новой записи быть не должно.
3. Открыть чужую заявку: содержимое недоступно.
4. Добавить ответ специалиста и проверить историю клиента.
5. Проверить фильтр статусов и пустой результат.
6. Повторить создание с клавиатуры и на мобильной ширине.

## Условия выпуска
Все критические сценарии пройдены, нет blocker/critical-дефектов, согласованы требования и API. Результаты сохраняются в карточках тест-кейсов.$doc$),
	('50000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000102', 'План первой версии «Мой бюджет»', 'spec', 'draft', '0.1', '30000000-0000-4000-8000-000000000006', 'Личный план разработки: операции, категории и месячный итог.',
$doc$# Задача
Понимать, сколько потрачено за месяц и какие категории занимают большую долю бюджета.

## Возможности
- Ручной ввод дохода или расхода: сумма, дата, категория, заметка.
- Список операций с фильтром по месяцу.
- Итог доходов, расходов и остатка.

## Правила
Сумма положительна и хранится в копейках. Валюта первой версии - рубли. Удаление операции требует подтверждения. Итог пересчитывается после создания, изменения и удаления.

## Порядок работы
Сначала модель данных и форма ввода, затем список и отчёт. Импорт банковских выписок отложен.

## Приёмка
После дохода 10000 рублей и расхода 1500 рублей отчёт показывает остаток 8500 рублей. Операция из другого месяца в итог не попадает.$doc$)
ON CONFLICT DO NOTHING;

INSERT INTO tasks (id, workspace_id, project_id, project_name, issue_key, title, description, status, priority, type, stream, assignee_id, estimate_hours, due_date)
VALUES
	('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Клиентский портал «Север»', 'PORTAL-1', 'Согласовать границы MVP', 'Проверить требования с командой. Результат: согласованный документ и список отложенных возможностей.', 'done', 'high', 'task', NULL, '30000000-0000-4000-8000-000000000001', 3, current_date - 2),
	('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Клиентский портал «Север»', 'PORTAL-2', 'Сверстать форму создания заявки', 'Поля темы, категории и описания. Ошибки рядом с полями, блокировка повторной отправки, управление клавиатурой. Критерии - в требованиях MVP.', 'in_progress', 'high', 'task', 'frontend', '30000000-0000-4000-8000-000000000002', 8, current_date + 3),
	('60000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Клиентский портал «Север»', 'PORTAL-3', 'Реализовать API создания заявки', 'Реализовать согласованный контракт, валидацию и проверку сессии. Сохранять заявку и начальную запись истории атомарно.', 'review', 'high', 'task', 'backend', '30000000-0000-4000-8000-000000000003', 10, current_date + 2),
	('60000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Клиентский портал «Север»', 'PORTAL-4', 'Проверить изоляцию заявок клиентов', 'Два клиента создают заявки. Проверить список, прямую ссылку и добавление комментария к чужой записи. Ожидается отказ без раскрытия данных.', 'todo', 'critical', 'task', 'qa', '30000000-0000-4000-8000-000000000004', 4, current_date + 5),
	('60000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Клиентский портал «Север»', 'PORTAL-5', 'Подготовить окружение демонстрации', 'Собрать frontend и API, подключить отдельную БД. Проверить запуск с пустой БД и сохранность записей после перезапуска.', 'todo', 'medium', 'task', 'devops', '30000000-0000-4000-8000-000000000005', 6, current_date + 4),
	('60000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000102', 'Мой бюджет', 'BUDGET-1', 'Создать категории расходов', 'Добавить продукты, транспорт, жильё и досуг. Названия обязательны, дубликаты запрещены.', 'done', 'medium', 'task', 'backend', '30000000-0000-4000-8000-000000000006', 3, current_date - 1),
	('60000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000102', 'Мой бюджет', 'BUDGET-2', 'Сделать форму ввода операции', 'Дата, сумма, категория и заметка. Нулевая и отрицательная суммы отклоняются. После сохранения операция появляется в списке.', 'in_progress', 'high', 'task', 'frontend', '30000000-0000-4000-8000-000000000006', 5, current_date + 2),
	('60000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000102', 'Мой бюджет', 'BUDGET-3', 'Посчитать месячный итог', 'Фильтровать операции по месяцу и выводить доходы, расходы и остаток. Проверить пример из спецификации.', 'backlog', 'medium', 'task', 'backend', '30000000-0000-4000-8000-000000000006', 4, current_date + 7)
ON CONFLICT DO NOTHING;

\getenv control_password GDF_CONTROL_PASSWORD
\getenv runtime_password GDF_RUNTIME_PASSWORD
CREATE ROLE gdf_app_control LOGIN PASSWORD :'control_password';
CREATE ROLE gdf_app_runtime LOGIN PASSWORD :'runtime_password';
GRANT gdf_control TO gdf_app_control;
GRANT gdf_runtime TO gdf_app_runtime;

COMMIT;
