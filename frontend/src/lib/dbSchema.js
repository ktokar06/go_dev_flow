import {
	PROJECT_STATUS,
	TASK_STATUS,
	PRIORITY,
	DOC_TYPE,
	DOC_STATUS,
	DEFECT_SEVERITY,
	DEFECT_STATUS,
	RELEASE_STATUS,
	RUN_STATUS,
	TEST_RESULT,
	MEMBER_STATE,
	MEETING_TYPE,
	SOURCE,
	EVENT_STATUS,
	METHODOLOGY,
	STREAM,
} from "lib/labels";

const ENVIRONMENT = {
	dev: { label: "Dev" },
	staging: { label: "Staging" },
	preprod: { label: "PreProd" },
	production: { label: "Production" },
};

const TEST_TYPE = {
	manual: { label: "Ручной" },
	automated: { label: "Автотест" },
};

const TEST_STATUS = {
	active: { label: "Активен" },
	draft: { label: "Черновик" },
	deprecated: { label: "Устарел" },
};

const field = (name, type, label, extra = {}) => ({ name, type, label, ...extra });

const ID = field("id", "uuid", "ID", {
	pk: true,
	readOnly: true,
	grid: false,
	note: "Первичный ключ, генерируется автоматически",
});

const CREATED = field("created_date", "date", "Создано", {
	readOnly: true,
	grid: false,
	system: true,
	note: "Системное поле аудита",
});

export const TABLES = [
	{
		name: "Project",
		label: "Проекты",
		kind: "relational",
		keyField: "name",
		description:
			"Корневая таблица портфеля. На неё ссылаются задачи, тест-кейсы, дефекты, прогоны, релизы и встречи.",
		position: { col: 0, row: 0 },
		fields: [
			ID,
			field("key", "string", "Код", { note: "Короткий код проекта, например MBC" }),
			field("name", "string", "Название"),
			field("methodology", "enum", "Методология", { options: METHODOLOGY }),
			field("status", "enum", "Статус", { options: PROJECT_STATUS }),
			field("owner_name", "string", "Владелец", {
				fk: { table: "TeamMember", valueField: "name", labelField: "name" },
			}),
			field("progress", "number", "Готовность, %"),
			field("team_size", "number", "Команда, чел."),
			field("repo", "string", "Репозиторий", { grid: false }),
			field("start_date", "date", "Старт", { grid: false }),
			field("target_date", "date", "Целевая дата", { grid: false }),
			field("description", "text", "Описание", { grid: false }),
			CREATED,
		],
	},
	{
		name: "TeamMember",
		label: "Сотрудники",
		kind: "relational",
		keyField: "name",
		description:
			"Справочник команды: на сотрудника ссылаются исполнители задач и дефектов, участники встреч и владельцы проектов.",
		position: { col: 1, row: 0 },
		fields: [
			ID,
			field("name", "string", "ФИО"),
			field("company", "string", "Компания"),
			field("team", "string", "Команда"),
			field("team_lead", "string", "Руководитель команды"),
			field("email", "string", "Почта"),
			field("role", "string", "Должность"),
			field("stream", "enum", "Направление", { options: STREAM }),
			field("specialty", "string", "Специальность", { grid: false }),
			field("seniority", "string", "Грейд"),
			field("employment_status", "enum", "Статус занятости", {
				options: {
					active: { label: "Работает" },
					probation: { label: "Испытательный срок" },
					vacation: { label: "В отпуске" },
					inactive: { label: "Неактивен" },
				},
			}),
			field("state", "enum", "Состояние", { options: MEMBER_STATE }),
			field("capacity_hours", "number", "Ёмкость, ч"),
			field("load", "number", "Загрузка, %"),
			field("progress", "number", "Прогресс, %"),
			field("hire_date", "date", "Дата выхода", { grid: false }),
			field("bio", "text", "О сотруднике", { grid: false }),
			CREATED,
		],
	},
	{
		name: "Meeting",
		label: "Встречи",
		kind: "relational",
		keyField: "title",
		description: "Календарь команды: встречи привязаны к проекту и к списку участников.",
		position: { col: 2, row: 0 },
		fields: [
			ID,
			field("title", "string", "Тема"),
			field("type", "enum", "Тип", { options: MEETING_TYPE }),
			field("date", "date", "Дата"),
			field("start_time", "string", "Начало, чч:мм"),
			field("duration", "number", "Длительность, мин"),
			field("project_id", "string", "Проект", {
				fk: { table: "Project", valueField: "id", labelField: "name" },
			}),
			field("organizer_name", "string", "Организатор", {
				fk: { table: "TeamMember", valueField: "name", labelField: "name" },
				grid: false,
			}),
			field("participants", "array", "Участники", {
				fkMany: { table: "TeamMember", valueField: "name", labelField: "name" },
				readOnly: true,
				grid: false,
				note: "Массив имён — связь N:M",
			}),
			field("link", "string", "Ссылка", { grid: false }),
			field("notes", "text", "Заметки", { grid: false }),
			CREATED,
		],
	},
	{
		name: "Task",
		label: "Задачи",
		kind: "relational",
		keyField: "title",
		description: "Рабочие единицы спринта: проект, исполнитель, статус и оценка.",
		position: { col: 0, row: 1 },
		fields: [
			ID,
			field("title", "string", "Задача"),
			field("project_id", "string", "Проект", {
				fk: { table: "Project", valueField: "id", labelField: "name" },
			}),
			field("project_name", "string", "Проект (денормализация)", { grid: false }),
			field("status", "enum", "Статус", { options: TASK_STATUS }),
			field("priority", "enum", "Приоритет", { options: PRIORITY }),
			field("assignee_name", "string", "Исполнитель", {
				fk: { table: "TeamMember", valueField: "name", labelField: "name" },
			}),
			field("estimate_hours", "number", "Оценка, ч"),
			field("spent_hours", "number", "Затрачено, ч"),
			field("due_date", "date", "Дедлайн", { grid: false }),
			field("sprint", "string", "Спринт"),
			field("blocked", "boolean", "Заблокирована", { grid: false }),
			field("parent_id", "string", "Родительская запись", {
				fk: { table: "TestCase", valueField: "id", labelField: "title" },
				grid: false,
				note: "Самоссылка на кейс или дефект",
			}),
			field("description", "text", "Описание", { grid: false }),
			CREATED,
		],
	},
	{
		name: "TestCase",
		label: "Тест-кейсы",
		kind: "relational",
		keyField: "title",
		description: "Библиотека проверок с шагами, ожидаемым результатом и связью с задачей.",
		position: { col: 1, row: 1 },
		fields: [
			ID,
			field("code", "string", "Код", { note: "Например TC-1042" }),
			field("title", "string", "Название"),
			field("project_id", "string", "Проект", {
				fk: { table: "Project", valueField: "id", labelField: "name" },
			}),
			field("stream", "enum", "Направление", { options: STREAM, grid: false }),
			field("type", "enum", "Тип", { options: TEST_TYPE }),
			field("priority", "enum", "Приоритет", { options: PRIORITY }),
			field("status", "enum", "Статус", { options: TEST_STATUS }),
			field("last_result", "enum", "Последний прогон", { options: TEST_RESULT }),
			field("assignee_name", "string", "Ответственный", {
				fk: { table: "TeamMember", valueField: "name", labelField: "name" },
			}),
			field("linked_task_id", "string", "Связанная задача", {
				fk: { table: "Task", valueField: "id", labelField: "title" },
				grid: false,
			}),
			field("steps", "text", "Шаги", { grid: false }),
			field("expected", "text", "Ожидаемый результат", { grid: false }),
			field("steps_done", "array", "Выполненные шаги", {
				grid: false,
				note: "Индексы чек-листа",
			}),
			CREATED,
		],
	},
	{
		name: "Defect",
		label: "Дефекты",
		kind: "relational",
		keyField: "title",
		description: "Дефекты с серьёзностью, окружением сборки и ссылками на кейс и задачу.",
		position: { col: 2, row: 1 },
		fields: [
			ID,
			field("title", "string", "Дефект"),
			field("project_id", "string", "Проект", {
				fk: { table: "Project", valueField: "id", labelField: "name" },
			}),
			field("severity", "enum", "Серьёзность", { options: DEFECT_SEVERITY }),
			field("status", "enum", "Статус", { options: DEFECT_STATUS }),
			field("assignee_name", "string", "Исполнитель", {
				fk: { table: "TeamMember", valueField: "name", labelField: "name" },
			}),
			field("test_case_code", "string", "Тест-кейс", {
				fk: { table: "TestCase", valueField: "code", labelField: "code" },
			}),
			field("linked_task_id", "string", "Связанная задача", {
				fk: { table: "Task", valueField: "id", labelField: "title" },
				grid: false,
			}),
			field("build", "string", "Сборка"),
			field("environment", "string", "Окружение", { grid: false }),
			field("description", "text", "Описание", { grid: false }),
			CREATED,
		],
	},
	{
		name: "TestRun",
		label: "Прогоны тестов",
		kind: "relational",
		keyField: "name",
		description: "Результаты прогонов: сколько тестов прошло, упало и было пропущено.",
		position: { col: 0, row: 2 },
		fields: [
			ID,
			field("name", "string", "Прогон"),
			field("project_id", "string", "Проект", {
				fk: { table: "Project", valueField: "id", labelField: "name" },
			}),
			field("build", "string", "Сборка"),
			field("environment", "enum", "Окружение", { options: ENVIRONMENT }),
			field("status", "enum", "Статус", { options: RUN_STATUS }),
			field("total", "number", "Всего"),
			field("passed", "number", "Прошло"),
			field("failed", "number", "Упало"),
			field("skipped", "number", "Пропущено", { grid: false }),
			field("duration", "string", "Длительность", { grid: false }),
			field("started_at", "date", "Запущен", { grid: false }),
			CREATED,
		],
	},
	{
		name: "Release",
		label: "Релизы",
		kind: "relational",
		keyField: "name",
		description: "Релизы по проектам: готовность, окружение и результаты Quality Gate.",
		position: { col: 1, row: 2 },
		fields: [
			ID,
			field("version", "string", "Версия"),
			field("name", "string", "Название"),
			field("project_id", "string", "Проект", {
				fk: { table: "Project", valueField: "id", labelField: "name" },
			}),
			field("status", "enum", "Статус", { options: RELEASE_STATUS }),
			field("readiness", "number", "Готовность, %"),
			field("environment", "string", "Окружение"),
			field("target_date", "date", "Дата релиза", { grid: false }),
			field("deployed_at", "date", "Выкачен", { grid: false }),
			field("gate_checks", "array", "Проверки Quality Gate", { grid: false }),
			field("notes", "text", "Заметки", { grid: false }),
			CREATED,
		],
	},
	{
		name: "Document",
		label: "Документы",
		kind: "document",
		keyField: "title",
		description:
			"Документная коллекция: markdown-контент, вложения и метаданные хранятся одним объектом без фиксированной схемы.",
		position: { col: 0, row: 3 },
		fields: [
			ID,
			field("title", "string", "Документ"),
			field("type", "enum", "Тип", { options: DOC_TYPE }),
			field("status", "enum", "Статус", { options: DOC_STATUS }),
			field("version", "string", "Версия"),
			field("owner_name", "string", "Владелец", {
				fk: { table: "TeamMember", valueField: "name", labelField: "name" },
			}),
			field("project_id", "string", "Проект", {
				fk: { table: "Project", valueField: "id", labelField: "name" },
			}),
			field("summary", "text", "Краткое описание", { grid: false }),
			field("content", "text", "Контент", { grid: false }),
			field("attachments", "array", "Вложения", {
				grid: false,
				note: "Вложенный JSON-массив файлов",
			}),
			CREATED,
		],
	},
	{
		name: "IntegrationEvent",
		label: "События интеграций",
		kind: "document",
		keyField: "message",
		description:
			"Поток событий Jenkins, Kafka и n8n: у каждого события свободная структура payload внутри документа.",
		position: { col: 1, row: 3 },
		fields: [
			ID,
			field("source", "enum", "Источник", { options: SOURCE }),
			field("type", "string", "Тип события"),
			field("status", "enum", "Статус", { options: EVENT_STATUS }),
			field("message", "text", "Сообщение"),
			field("topic", "string", "Топик"),
			field("project_name", "string", "Проект"),
			field("occurred_at", "date", "Время события", {
				grid: false,
				note: "ISO-таймстамп события",
			}),
			CREATED,
		],
	},
];

export const ENTITY_INDEX = Object.fromEntries(TABLES.map((table) => [table.name, table]));

export const RELATIONAL_TABLES = TABLES.filter((table) => table.kind === "relational");

export const DOCUMENT_TABLES = TABLES.filter((table) => table.kind === "document");

export const RELATIONS = TABLES.flatMap((table) =>
	table.fields
		.filter((item) => item.fk || item.fkMany)
		.map((item) => {
			const link = item.fk || item.fkMany;
			return {
				from: table.name,
				field: item.name,
				to: link.table,
				target: link.valueField,
				kind: item.fkMany ? "N:M" : "N:1",
			};
		}),
);
