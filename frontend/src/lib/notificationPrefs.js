const KEY = "godevflow-notification-prefs";

export const NOTIFICATION_TYPES = [
	{
		id: "task",
		label: "Задачи",
		hint: "Назначение, смена статуса, комментарии",
	},
	{
		id: "defect",
		label: "Дефекты",
		hint: "Новые баги и изменения по вашим дефектам",
	},
	{
		id: "release",
		label: "Релизы",
		hint: "Quality Gate и выкат в Production",
	},
	{ id: "blocker", label: "Блокеры", hint: "Блокирующие проблемы в проекте" },
	{
		id: "other",
		label: "Прочее",
		hint: "Встречи, запросы и системные события",
	},
];

const DEFAULTS = Object.fromEntries(
	NOTIFICATION_TYPES.map((type) => [
		type.id,
		{ inApp: true, sound: type.id === "blocker" },
	]),
);

export function loadNotificationPrefs() {
	if (typeof window === "undefined") return DEFAULTS;
	try {
		const stored = JSON.parse(window.localStorage.getItem(KEY) || "{}");
		return Object.fromEntries(
			NOTIFICATION_TYPES.map((type) => [
				type.id,
				{ ...DEFAULTS[type.id], ...(stored[type.id] || {}) },
			]),
		);
	} catch {
		return DEFAULTS;
	}
}

export function saveNotificationPrefs(prefs) {
	window.localStorage.setItem(KEY, JSON.stringify(prefs));
	window.dispatchEvent(new Event("godevflow-notification-prefs"));
}

export const isNotificationEnabled = (prefs, type) =>
	(prefs[type] || prefs.other)?.inApp !== false;