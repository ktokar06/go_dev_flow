import { useId, useState } from "react";
import { Link, useRouterState } from "lib/navigation";
import {
	LayoutDashboard,
	FolderKanban,
	FileText,
	ListChecks,
	KanbanSquare,
	ClipboardCheck as FlaskConical,
	Bug,
	Rocket,
	UserRound,
	CalendarDays,
	Database,
	GitBranch,
	Workflow,
	Radio,
	Server,
	PanelsTopLeft,
	CloudCog,
	MessageSquareText,
	ChevronDown,
	ChevronRight,
	Building2,
} from "components/ui/icons";
import { useAuth } from "lib/AuthContext";
import { cn } from "lib/utils";
import { canAccessPath, hasPermission, specializations } from "lib/roles";

const COMMON_GROUPS = [
	{
		label: "Обзор",
		items: [
			{
				to: "/dashboard",
				label: "Центр управления",
				icon: LayoutDashboard,
			},
		],
	},
	{
		label: "Портфель",
		items: [
			{ to: "/projects", label: "Проекты", icon: FolderKanban },
			{ to: "/docs", label: "Документация", icon: FileText },
		],
	},
	{
		label: "Поставка",
		items: [
			{ to: "/tasks", label: "Доска", icon: KanbanSquare, exact: true },
			{ to: "/testing", label: "Тестирование", icon: FlaskConical },
			{ to: "/defects", label: "Дефекты", icon: Bug },
			{ to: "/releases", label: "Релизы", icon: Rocket },
		],
	},
	{
		label: "Команда",
		items: [
			{ to: "/team", label: "Опора", icon: UserRound },
			{ to: "/calendar", label: "Календарь", icon: CalendarDays },
		],
	},
	{
		label: "Интеграции",
		items: [
			{
				to: "/database",
				label: "База данных",
				icon: Database,
				permission: "view_database",
			},
			{ to: "/integrations/jenkins", label: "Jenkins", icon: GitBranch },
			{ to: "/integrations/n8n", label: "n8n", icon: Workflow },
			{ to: "/integrations/kafka", label: "Kafka", icon: Radio },
		],
	},
	{
		label: "Направления",
		permission: "view_directions",
		items: [
			{ to: "/backend", label: "Backend", icon: Server },
			{ to: "/frontend", label: "Frontend", icon: PanelsTopLeft },
			{ to: "/devops", label: "DevOps", icon: CloudCog },
			{ to: "/virtual-machines", label: "VM", icon: Server },
			{ to: "/testing?stream=qa", label: "QA", icon: FlaskConical },
		],
	},
];

const REQUESTS_GROUP = {
	label: "Рабочие запросы",
	items: [
		{
			to: "/requests",
			label: "Доступы и документы",
			icon: MessageSquareText,
		},
	],
};

const QUALITY_GROUP = {
	label: "Качество",
	items: [
		{ to: "/testing", label: "Тест-кейсы и чек-листы", icon: FlaskConical },
		{ to: "/defects", label: "Дефекты", icon: Bug },
		{ to: "/docs", label: "Документация", icon: FileText },
	],
};

const DEVOPS_QUALITY_GROUP = {
	label: "DevOps качество",
	items: [
		{ to: "/testing", label: "Тест-кейсы DevOps", icon: FlaskConical },
		{ to: "/defects", label: "Дефекты DevOps", icon: Bug },
		{ to: "/docs", label: "Документация DevOps", icon: FileText },
	],
};

const DBA_QUALITY_GROUP = {
	label: "Качество данных",
	items: [
		{ to: "/testing", label: "Тест-кейсы DBA", icon: FlaskConical },
		{ to: "/defects", label: "Дефекты БД", icon: Bug },
		{ to: "/docs", label: "Документация БД", icon: FileText },
	],
};

const workGroup = (stream) => ({
	label: "Работа",
	items: [
		{ to: "/tasks", label: "Доска", icon: KanbanSquare, exact: true },
		{ to: "/tasks/list?mine=1", label: "Мои задачи", icon: ListChecks },
		{ to: "/projects", label: "Проекты", icon: FolderKanban },
	].map((item) => ({ ...item, stream })),
});

const ROLE_GROUPS = {
	team_lead: [
		{
			label: "Обзор",
			items: [
				{
					to: "/dashboard",
					label: "Технический обзор",
					icon: LayoutDashboard,
				},
				{ to: "/releases", label: "Качество релиза", icon: Rocket },
			],
		},
		workGroup(null),
		{
			label: "Направления",
			items: [
				{ to: "/backend", label: "Backend", icon: Server },
				{ to: "/frontend", label: "Frontend", icon: PanelsTopLeft },
				{ to: "/devops", label: "DevOps", icon: CloudCog },
				{ to: "/integrations", label: "Интеграции", icon: Workflow },
				{ to: "/database", label: "База данных", icon: Database },
			],
		},
		{
			label: "Инфраструктура и сервисы",
			items: [
				{ to: "/virtual-machines", label: "VM", icon: Server },
				{
					to: "/integrations/jenkins",
					label: "Jenkins",
					icon: GitBranch,
				},
				{ to: "/integrations/kafka", label: "Kafka", icon: Radio },
				{ to: "/integrations/n8n", label: "n8n", icon: Workflow },
			],
		},
		QUALITY_GROUP,
	],
	frontend: [
		{
			label: "Frontend",
			items: [
				{ to: "/dashboard", label: "Мой обзор", icon: LayoutDashboard },
				{ to: "/frontend", label: "UI и экраны", icon: PanelsTopLeft },
				{
					to: "/integrations/jenkins",
					label: "Jenkins",
					icon: GitBranch,
				},
			],
		},
		workGroup("frontend"),
		QUALITY_GROUP,
	],
	backend: [
		{
			label: "Backend",
			items: [
				{ to: "/dashboard", label: "Мой обзор", icon: LayoutDashboard },
				{ to: "/backend", label: "API и сервисы", icon: Server },
				{
					to: "/integrations/jenkins",
					label: "Jenkins",
					icon: GitBranch,
				},
				{ to: "/integrations/kafka", label: "Kafka", icon: Radio },
				{ to: "/integrations/n8n", label: "n8n", icon: Workflow },
			],
		},
		workGroup("backend"),
		QUALITY_GROUP,
	],
	devops: [
		{
			label: "DevOps",
			items: [
				{
					to: "/dashboard",
					label: "DevOps-обзор",
					icon: LayoutDashboard,
				},
				{ to: "/devops", label: "Инфраструктура", icon: CloudCog },
				{ to: "/virtual-machines", label: "VM", icon: Server },
				{ to: "/releases", label: "Релизы", icon: Rocket },
			],
		},
		{
			label: "Сервисы",
			items: [
				{
					to: "/integrations/jenkins",
					label: "Jenkins",
					icon: GitBranch,
				},
				{ to: "/integrations/kafka", label: "Kafka", icon: Radio },
				{ to: "/integrations/n8n", label: "n8n", icon: Workflow },
			],
		},
		workGroup("devops"),
		DEVOPS_QUALITY_GROUP,
	],
	dba: [
		{
			label: "Базы данных",
			items: [
				{ to: "/dashboard", label: "Обзор БД", icon: LayoutDashboard },
				{ to: "/database", label: "Схема и данные", icon: Database },
				{
					to: "/integrations/jenkins",
					label: "Jenkins",
					icon: GitBranch,
				},
			],
		},
		workGroup("database"),
		DBA_QUALITY_GROUP,
	],
	qa: [
		{
			label: "Тестирование",
			items: [
				{ to: "/dashboard", label: "QA-обзор", icon: LayoutDashboard },
				{
					to: "/testing",
					label: "Тест-кейсы и API",
					icon: FlaskConical,
				},
				{ to: "/defects", label: "Баг-репорты", icon: Bug },
				{
					to: "/docs",
					label: "Тест-планы и документация",
					icon: FileText,
				},
				{ to: "/releases", label: "Quality Gate", icon: Rocket },
			],
		},
		workGroup("qa"),
	],
};

function isActive(item, location) {
	const [itemPath, itemQuery] = item.to.split("?");
	if (item.exact)
		return (
			location.pathname === itemPath ||
			location.pathname === `${itemPath}/`
		);
	const params =
		typeof location.search === "string"
			? new URLSearchParams(location.search)
			: new URLSearchParams(location.search || {});
	if (itemQuery)
		return (
			location.pathname === itemPath &&
			new URLSearchParams(itemQuery).toString() === params.toString()
		);
	return (
		location.pathname === itemPath ||
		(location.pathname.startsWith(`${itemPath}/`) && !params.get("stream"))
	);
}

function NavGroup({ group, location, onNavigate, user }) {
	const groupId = useId();
	const secondary = [
		"Интеграции",
		"Направления",
		"Инфраструктура и сервисы",
		"Рабочие запросы",
		"Сервисы",
	].includes(group.label);
	const [open, setExpanded] = useState(
		() =>
			!secondary || group.items.some((item) => isActive(item, location)),
	);
	const items = group.items.filter(
		(item) => !(item.permission && !hasPermission(user, item.permission)),
	);
	if (
		!items.length ||
		(group.permission && !hasPermission(user, group.permission))
	)
		return null;
	return (
		<div>
			<button
				type="button"
				onClick={() => setExpanded(!open)}
				aria-expanded={open}
				aria-controls={open ? groupId : undefined}
				className="ds-nav-group"
			>
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"h-3.5 w-3.5 transition-transform",
						!open && "-rotate-90",
					)}
				/>
				{group.label}
			</button>
			{open && (
				<ul id={groupId} className="mt-0.5 space-y-px">
					{items.map((item) =>
						item.children ? (
							<NavParent
								key={item.to}
								item={item}
								location={location}
								onNavigate={onNavigate}
							/>
						) : (
							(() => {
								const active = isActive(item, location);
								return (
									<li key={item.to}>
										<Link
											to={item.to}
											activeOptions={{
												exact: true,
												includeSearch: false,
											}}
											activeProps={{
												"aria-current": undefined,
												className: "",
											}}
											onClick={onNavigate}
											aria-current={
												active ? "page" : undefined
											}
											title={item.label}
											className={cn(
												"ds-nav-item",
												active && "is-active",
											)}
										>
											<item.icon
												aria-hidden="true"
												className="h-4 w-4 shrink-0"
												strokeWidth={1.9}
											/>
											<span className="truncate">
												{item.label}
											</span>
										</Link>
									</li>
								);
							})()
						),
					)}
				</ul>
			)}
		</div>
	);
}

function NavParent({ item, location, onNavigate }) {
	const groupId = useId();
	const inside =
		location.pathname === item.to ||
		location.pathname.startsWith(`${item.to}/`);
	const [open, setOpen] = useState(inside);
	return (
		<li>
			<button
				type="button"
				onClick={() => setOpen((v) => !v)}
				aria-expanded={open}
				aria-controls={open ? groupId : undefined}
				title={item.label}
				className={cn(
					"ds-nav-item w-full",
					inside && !open && "is-active",
				)}
			>
				<item.icon
					aria-hidden="true"
					className="h-4 w-4 shrink-0"
					strokeWidth={1.9}
				/>
				<span className="flex-1 truncate text-left">{item.label}</span>
				<ChevronRight
					aria-hidden="true"
					className={cn(
						"h-3.5 w-3.5 transition-transform",
						open && "rotate-90",
					)}
				/>
			</button>
			{open && (
				<ul id={groupId} className="mt-px space-y-px pl-4">
					{item.children.map((child) => {
						const active = isActive(child, location);
						return (
							<li key={child.to}>
								<Link
									to={child.to}
									activeOptions={{ exact: true }}
									activeProps={{
										"aria-current": undefined,
										className: "",
									}}
									onClick={onNavigate}
									aria-current={active ? "page" : undefined}
									title={child.label}
									className={cn(
										"ds-nav-item",
										active && "is-active",
									)}
								>
									<child.icon
										aria-hidden="true"
										className="h-4 w-4 shrink-0"
										strokeWidth={1.9}
									/>
									<span className="truncate">
										{child.label}
									</span>
								</Link>
							</li>
						);
					})}
				</ul>
			)}
		</li>
	);
}

export default function Sidebar({ onNavigate }) {
	const location = useRouterState({ select: (state) => state.location });
	const { user } = useAuth();

	const roles = specializations(user);
	const baseGroups =
		roles.length > 1
			? [
					COMMON_GROUPS[0],
					workGroup(null),
					...COMMON_GROUPS.slice(1).map((group) => ({
						...group,
						permission: undefined,
						items: group.items.filter(
							(item) =>
								item.to !== "/testing?stream=qa" ||
								roles.includes("qa"),
						),
					})),
				]
			: ROLE_GROUPS[user?.role]
				? [...ROLE_GROUPS[user.role], COMMON_GROUPS[3]]
				: user?.role === "admin"
					? [
							COMMON_GROUPS[0],
							workGroup(null),
							...COMMON_GROUPS.slice(1),
						]
					: [COMMON_GROUPS[0], workGroup(null), COMMON_GROUPS[3]];
	const seen = new Set();
	const overview = {
		label: "Обзор",
		items: [
			...(baseGroups.find((group) => group.label === "Обзор")?.items ||
				[]),
			{
				to: "/workspaces",
				label: "Рабочие пространства",
				icon: Building2,
			},
		],
	};
	const integrationGroup = {
		label: "Интеграции",
		items: COMMON_GROUPS[4].items.filter((item) =>
			item.to.startsWith("/integrations/"),
		),
	};
	const groups = [
		overview,
		...baseGroups.filter((group) => group.label !== "Обзор"),
		integrationGroup,
		REQUESTS_GROUP,
	]
		.map((group) => ({
			...group,
			items: group.items.filter((item) => {
				if (seen.has(item.to)) return false;
				const allowed = canAccessPath(user, item.to.split("?")[0]);
				if (allowed) seen.add(item.to);
				return allowed;
			}),
		}))
		.filter((group) => group.items.length);

	return (
		<nav
			aria-label="Разделы"
			className="scroll-thin flex h-full w-full flex-col gap-3 overflow-y-auto px-3 pb-6 pt-3"
		>
			{groups.map((group) => (
				<NavGroup
					key={group.label}
					group={group}
					location={location}
					onNavigate={onNavigate}
					user={user}
				/>
			))}
		</nav>
	);
}