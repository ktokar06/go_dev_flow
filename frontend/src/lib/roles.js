const USER_ROLES = {
	fullstack: {
		label: "Full-stack",
		description: "Frontend и backend разработка",
	},
	admin: { label: "Администратор", description: "Полный доступ к платформе" },
	team_lead: {
		label: "Team Lead",
		description: "Техническое направление, архитектура и развитие команды",
	},
	frontend: {
		label: "Frontend Engineer",
		description:
			"Пользовательский интерфейс, состояние и производительность",
	},
	backend: {
		label: "Backend Engineer",
		description: "API, бизнес-логика, данные и интеграции",
	},
	devops: {
		label: "DevOps Engineer",
		description: "CI/CD, окружения, интеграции и надёжность поставки",
	},
	dba: {
		label: "DBA",
		description:
			"Базы данных: схема, миграции, индексы, бэкапы и производительность",
	},
	qa: {
		label: "QA Engineer",
		description: "Тест-кейсы, документация, регресс и дефекты",
	},
};

const ROLE_PERMISSIONS = {
	admin: [
		"view_all",
		"manage_team",
		"manage_projects",
		"manage_project_members",
		"manage_delivery",
		"manage_tasks",
		"manage_documents",
		"manage_tests",
		"manage_defects",
		"manage_releases",
		"run_quality_gate",
		"approve_release",
		"deploy_production",
		"rollback_production",
		"manage_integrations",
		"manage_system",
		"manage_database",
		"view_team_metrics",
		"view_integrations",
		"view_directions",
		"view_database",
	],
	team_lead: [
		"view_projects",
		"manage_projects",
		"manage_project_members",
		"manage_delivery",
		"manage_tasks",
		"manage_documents",
		"manage_defects",
		"manage_releases",
		"run_quality_gate",
		"approve_release",
		"deploy_production",
		"rollback_production",
		"view_team",
		"view_team_metrics",
		"view_directions",
		"view_integrations",
		"view_database",
		"view_calendar",
	],
	frontend: ["view_projects", "view_own_work", "view_team", "view_calendar"],
	backend: ["view_projects", "view_own_work", "view_team", "view_calendar"],
	fullstack: [
		"view_projects",
		"view_own_work",
		"view_team",
		"view_calendar",
		"manage_tests",
		"manage_defects",
	],
	devops: [
		"view_projects",
		"view_own_work",
		"manage_tasks",
		"manage_documents",
		"manage_defects",
		"manage_releases",
		"run_quality_gate",
		"deploy_production",
		"rollback_production",
		"manage_integrations",
		"view_team",
		"view_calendar",
		"view_integrations",
		"view_database",
	],
	qa: [
		"view_projects",
		"view_own_work",
		"manage_tests",
		"manage_defects",
		"run_quality_gate",
		"view_team",
		"view_calendar",
	],
	dba: [
		"view_projects",
		"view_own_work",
		"view_team",
		"view_calendar",
		"view_integrations",
		"view_database",
	],
};

const COMMON_PATHS = [
	"/dashboard",
	"/requests",
	"/calendar",
	"/team",
	"/settings",
	"/workspaces",
];

const QUALITY_PATHS = [
	"/tasks",
	"/testing",
	"/defects",
	"/docs",
	"/projects",
	"/code",
];

const ROLE_PATHS = {
	qa: [...QUALITY_PATHS, "/releases"],
	frontend: [...QUALITY_PATHS, "/frontend", "/integrations"],
	backend: [...QUALITY_PATHS, "/backend", "/integrations"],
	fullstack: [...QUALITY_PATHS, "/frontend", "/backend", "/integrations"],
	devops: [
		...QUALITY_PATHS,
		"/devops",
		"/virtual-machines",
		"/integrations",
		"/releases",
		"/database",
	],
	dba: [...QUALITY_PATHS, "/database", "/backend", "/integrations"],
	team_lead: [
		...QUALITY_PATHS,
		"/frontend",
		"/backend",
		"/devops",
		"/virtual-machines",
		"/releases",
		"/integrations",
		"/database",
	],
};

export function integrationSources(user) {
	return user?.workspace ? user.integration_sources || [] : [];
}

export function specializations(user) {
	const roles = user?.professional_roles?.length
		? user.professional_roles
		: [user?.professional_role || user?.role];

	return [
		...new Set(
			roles
				.flatMap((role) =>
					role === "fullstack" ? ["frontend", "backend"] : [role],
				)
				.filter(Boolean),
		),
	];
}

export function availableStreams(user) {
	const roles = specializations(user);
	if (user?.role === "admin" || roles.includes("team_lead")) return [];
	return roles
		.map((role) => (role === "dba" ? "database" : role))
		.filter((role) =>
			["frontend", "backend", "qa", "devops", "database"].includes(role),
		);
}

export function canAccessPath(user, path) {
	if (!user?.workspace) return path === "/workspaces" || path === "/settings";
	if (path === "/integrations") return integrationSources(user).length > 0;
	if (path.startsWith("/integrations/"))
		return integrationSources(user).includes(path.split("/")[2]);
	const createPermissions = {
		"/projects/new": "manage_projects",
		"/tasks/new": "manage_tasks",
		"/testing/new": "manage_tests",
		"/testing/runs/new": "manage_tests",
		"/defects/new": "manage_defects",
		"/docs/new": "manage_documents",
		"/releases/new": "manage_releases",
		"/team/new": "manage_team",
	};
	const permission = createPermissions[path.replace(/\/$/, "")];
	if (permission && !hasPermission(user, permission)) return false;
	if (user?.role === "admin") return true;
	const allowed = specializations(user).flatMap(
		(role) => ROLE_PATHS[role] || QUALITY_PATHS,
	);
	return [...COMMON_PATHS, ...allowed].some(
		(prefix) => path === prefix || path.startsWith(`${prefix}/`),
	);
}

export function hasPermission(user, permission) {
	if (!user?.workspace) return false;
	if (
		["manage_tasks", "manage_documents", "view_projects"].includes(
			permission,
		)
	)
		return true;
	if (
		user.workspace_role === "member" &&
		[
			"manage_team",
			"manage_projects",
			"manage_project_members",
			"view_team_metrics",
		].includes(permission)
	)
		return false;
	if (
		specializations(user).some((role) =>
			[
				"frontend",
				"backend",
				"devops",
				"dba",
				"qa",
				"team_lead",
			].includes(role),
		) &&
		["manage_tests", "manage_defects"].includes(permission)
	)
		return true;
	const permissions =
		user?.role === "admin"
			? ROLE_PERMISSIONS.admin
			: specializations(user).flatMap(
					(role) => ROLE_PERMISSIONS[role] || [],
				);
	return permissions.includes(permission) || permissions.includes("view_all");
}

export function roleLabel(role) {
	return USER_ROLES[role]?.label || "Без роли";
}