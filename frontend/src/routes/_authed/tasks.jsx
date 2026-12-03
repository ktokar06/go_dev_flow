import {
	Link,
	Outlet,
	defineRoute as createFileRoute,
	useRouterState,
} from "lib/navigation";
import {
	CalendarRange,
	Columns3,
	Globe,
	ListTodo,
	Rows3,
	Timer,
} from "components/ui/icons";
import { cn } from "lib/utils";

export const Route = createFileRoute("/_authed/tasks")({
	head: () => ({ meta: [{ title: "Задачи - GoDevFlow" }] }),
	component: TasksLayout,
});

const SECTIONS = [
	{ to: "/tasks/summary", label: "Сводка", icon: Globe },
	{ to: "/tasks/list", label: "Список", icon: Rows3 },
	{ to: "/tasks", label: "Доска", icon: Columns3, exact: true },
	{ to: "/tasks/backlog", label: "Бэклог", icon: ListTodo },
	{ to: "/tasks/sprints", label: "Спринты", icon: Timer },
	{ to: "/tasks/timeline", label: "Хронология", icon: CalendarRange },
];

function TasksLayout() {
	const path = useRouterState({ select: (state) => state.location.pathname });
	const isActive = (section) =>
		section.exact
			? path === section.to || path === `${section.to}/`
			: path.startsWith(section.to);

	return (
		<div className="space-y-5">
			<div>
				<p className="text-[13px] text-muted-foreground">
					Проекты / Поставка
				</p>
				<h1 className="mt-1 font-heading text-[30px] leading-tight">
					Задачи команды
				</h1>
			</div>
			<nav
				className="jira-tabs scroll-thin flex gap-1 overflow-x-auto"
				aria-label="Разделы задач"
			>
				{SECTIONS.map((section) => {
					const active = isActive(section);
					return (
						<Link
							key={section.to}
							to={section.to}
							aria-current={active ? "page" : undefined}
							className={cn(
								"jira-tab relative flex shrink-0 items-center gap-1.5 px-2 pb-2.5 pt-1 text-[14px]",
								active
									? "is-active font-semibold text-foreground"
									: "text-muted-foreground hover:text-foreground",
							)}
						>
							<section.icon
								aria-hidden="true"
								className="h-4 w-4"
								strokeWidth={1.9}
							/>
							{section.label}
						</Link>
					);
				})}
			</nav>
			<Outlet />
		</div>
	);
}