import {
	Link,
	defineRoute as createFileRoute,
	useNavigate,
} from "lib/navigation";
import { CalendarRange, Plus } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import ScopeFilters from "components/board/ScopeFilters";
import { useTaskScope } from "hooks/useTaskScope";
import { TASK_STATUS } from "lib/labels";
import { formatDate } from "lib/format";

export const Route = createFileRoute("/_authed/tasks/timeline")({
	head: () => ({ meta: [{ title: "Хронология - GoDevFlow" }] }),
	component: TimelinePage,
});

const BAR = {
	backlog: "status-idle",
	todo: "status-info",
	in_progress: "status-warning",
	review: "status-violet",
	testing: "status-danger",
	done: "status-success",
};

const DAY = 86400000;
const startOf = (task) =>
	new Date(task.created_date || task.due_date).getTime();
const endOf = (task) => new Date(task.due_date).getTime();

function TimelinePage() {
	const goCreate = useNavigate();
	const {
		visible,
		projects,
		members,
		loading,
		projectId,
		setProjectId,
		assignee,
		setAssignee,
	} = useTaskScope();

	const dated = visible
		.filter((task) => task.due_date)
		.sort((a, b) => startOf(a) - startOf(b));
	const min = dated.length ? Math.min(...dated.map(startOf)) : 0;
	const max = dated.length ? Math.max(...dated.map(endOf)) : 0;
	const span = Math.max(max - min, DAY);
	const today = Date.now();
	const todayOffset =
		today > min && today < max ? ((today - min) / span) * 100 : null;

	const position = (task) => {
		const start = startOf(task);
		const end = Math.max(endOf(task), start + DAY);
		return {
			left: `${Math.max(((start - min) / span) * 100, 0)}%`,
			width: `${Math.max(((end - start) / span) * 100, 2.5)}%`,
		};
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<ScopeFilters
					projects={projects}
					members={members}
					projectId={projectId}
					onProject={setProjectId}
					assignee={assignee}
					onAssignee={setAssignee}
				>
					<span className="chip-idle">
						Со сроками: {dated.length}
					</span>
				</ScopeFilters>
				<ActionButton onClick={() => goCreate({ to: "/tasks/new" })}>
					<Plus className="h-3.5 w-3.5" />
					Новая задача
				</ActionButton>
			</div>

			{loading ? (
				<div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
			) : dated.length === 0 ? (
				<EmptyState
					icon={CalendarRange}
					title="Нет задач со сроками"
					hint="Укажите срок у задачи, чтобы она появилась на хронологии."
				/>
			) : (
				<section className="panel p-4">
					<div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
						<span className="num">
							{formatDate(new Date(min).toISOString(), "d MMM")}
						</span>
						<span className="num">
							{formatDate(new Date(max).toISOString(), "d MMM")}
						</span>
					</div>

					<div className="relative mt-2 space-y-1.5">
						{todayOffset !== null && (
							<div
								className="pointer-events-none absolute inset-y-0 z-10 w-px bg-accent/60"
								style={{ left: `${todayOffset}%` }}
							/>
						)}
						{dated.map((task) => (
							<div
								key={task.id}
								className="grid grid-cols-[minmax(0,1fr)] gap-1 sm:grid-cols-[minmax(140px,32%)_1fr] sm:items-center"
							>
								<Link
									to="/tasks/$taskId"
									params={{ taskId: task.id }}
									className="truncate text-[11.5px] transition hover:text-accent"
									title={task.title}
								>
									{task.title}
								</Link>
								<div className="relative h-5 rounded-md bg-muted/50">
									<div
										className={`absolute inset-y-0 rounded-md ${BAR[task.status] || "status-idle"}`}
										style={position(task)}
										title={`${TASK_STATUS[task.status]?.label || task.status} · до ${formatDate(task.due_date, "d MMM")}`}
									/>
								</div>
							</div>
						))}
					</div>

					<div className="mt-3 flex flex-wrap gap-1.5">
						{Object.entries(TASK_STATUS).map(([key, item]) => (
							<span
								key={key}
								className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"
							>
								<span
									className={`h-2 w-2 rounded-sm ${BAR[key]}`}
								/>
								{item.label}
							</span>
						))}
					</div>
				</section>
			)}
		</div>
	);
}