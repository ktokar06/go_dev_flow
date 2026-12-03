export const PROJECT_STATUS = {
	planning: { label: "Планирование", className: "chip-info" },
	active: { label: "В работе", className: "chip-ok" },
	at_risk: { label: "Под риском", className: "chip-warn" },
	released: { label: "Выпущен", className: "chip-idle" },
	archived: { label: "В архиве", className: "chip-idle" },
};

export const TASK_STATUS = {
	backlog: { label: "Бэклог", className: "chip-idle" },
	todo: { label: "К выполнению", className: "chip-info" },
	in_progress: { label: "В работе", className: "chip-warn" },
	review: { label: "Code Review", className: "chip-info" },
	testing: { label: "Тестирование", className: "chip-warn" },
	done: { label: "Готово", className: "chip-ok" },
};

export const TASK_STATUS_ORDER = [
	"backlog",
	"todo",
	"in_progress",
	"review",
	"testing",
	"done",
];

export const TASK_TYPE = {
	story: { label: "Story", className: "chip-info" },
	task: { label: "Task", className: "chip-idle" },
	bug: { label: "Bug", className: "chip-risk" },
	epic: { label: "Epic", className: "chip-warn" },
	subtask: { label: "Sub-task", className: "chip-ok" },
	improvement: { label: "Improvement", className: "chip-info" },
};

export const PRIORITY = {
	low: { label: "Низкий", className: "chip-idle" },
	medium: { label: "Средний", className: "chip-info" },
	high: { label: "Высокий", className: "chip-warn" },
	critical: { label: "Критический", className: "chip-risk" },
};

export const DOC_TYPE = {
	spec: { label: "Спецификация", className: "chip-info" },
	requirements: { label: "Требования", className: "chip-info" },
	adr: { label: "ADR", className: "chip-warn" },
	api: { label: "API", className: "chip-ok" },
	design: { label: "Дизайн", className: "chip-warn" },
	runbook: { label: "Runbook", className: "chip-idle" },
	test_plan: { label: "Тест-план", className: "chip-ok" },
	test_strategy: { label: "Стратегия тестирования", className: "chip-ok" },
	checklist: { label: "Чек-лист", className: "chip-info" },
};

export const DOC_STATUS = {
	draft: { label: "Черновик", className: "chip-idle" },
	in_review: { label: "На ревью", className: "chip-warn" },
	approved: { label: "Согласован", className: "chip-ok" },
	outdated: { label: "Устарел", className: "chip-risk" },
};

export const DEFECT_SEVERITY = {
	minor: { label: "Minor", className: "chip-idle" },
	major: { label: "Major", className: "chip-warn" },
	critical: { label: "Critical", className: "chip-risk" },
	blocker: { label: "Blocker", className: "chip-risk" },
};

export const DEFECT_STATUS = {
	open: { label: "Открыт", className: "chip-risk" },
	in_progress: { label: "В работе", className: "chip-warn" },
	in_review: { label: "На проверке", className: "chip-info" },
	resolved: { label: "Исправлен", className: "chip-ok" },
	closed: { label: "Закрыт", className: "chip-idle" },
};

export const RELEASE_STATUS = {
	planning: { label: "Планирование", className: "chip-info" },
	in_qa: { label: "Тестирование", className: "chip-warn" },
	blocked: { label: "Заблокирован", className: "chip-risk" },
	ready: { label: "Готов к выкату", className: "chip-ok" },
	deployed: { label: "В Production", className: "chip-ok" },
	rolled_back: { label: "Откат", className: "chip-idle" },
};

export const RUN_STATUS = {
	running: { label: "Идёт", className: "chip-info" },
	passed: { label: "Пройден", className: "chip-ok" },
	failed: { label: "Провален", className: "chip-risk" },
	aborted: { label: "Прерван", className: "chip-idle" },
};

export const TEST_RESULT = {
	passed: { label: "Пройден", className: "chip-ok" },
	failed: { label: "Провален", className: "chip-risk" },
	blocked: { label: "Заблокирован", className: "chip-warn" },
	not_run: { label: "Не запускался", className: "chip-idle" },
};

export const MEMBER_STATE = {
	focus: { label: "В работе", className: "chip-ok" },
	available: { label: "Свободен", className: "chip-info" },
	meeting: { label: "На встречах", className: "chip-info" },
	overloaded: { label: "Перегрузка", className: "chip-risk" },
	away: { label: "Нет на связи", className: "chip-idle" },
};

export const MEETING_TYPE = {
	sync: { label: "Синк", className: "chip-info" },
	review: { label: "Ревью", className: "chip-warn" },
	one_on_one: { label: "1:1", className: "chip-warn" },
	planning: { label: "Планирование", className: "chip-ok" },
	demo: { label: "Демо", className: "chip-info" },
	retrospective: { label: "Ретро", className: "chip-idle" },
};

export const SOURCE = {
	jenkins: { label: "Jenkins", className: "chip-info" },
	kafka: { label: "Kafka", className: "chip-warn" },
	n8n: { label: "n8n", className: "chip-ok" },
};

export const EVENT_STATUS = {
	success: { label: "Успешно", className: "chip-ok" },
	failed: { label: "Ошибка", className: "chip-risk" },
	warning: { label: "Внимание", className: "chip-warn" },
	info: { label: "Событие", className: "chip-info" },
};

export const METHODOLOGY = {
	scrum: { label: "Scrum", className: "chip-info" },
	kanban: { label: "Kanban", className: "chip-ok" },
	waterfall: { label: "WaterFall", className: "chip-warn" },
};

export const STREAM = {
	frontend: { label: "Frontend", className: "chip-info" },
	backend: { label: "Backend", className: "chip-warn" },
	qa: { label: "QA", className: "chip-ok" },
	devops: { label: "DevOps", className: "chip-risk" },
	database: { label: "Базы данных", className: "chip-info" },
};

export const options = (map) =>
	Object.entries(map).map(([value, item]) => ({ value, label: item.label }));