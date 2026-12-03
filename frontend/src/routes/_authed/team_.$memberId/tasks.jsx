import { StatusLozenge } from "components/workitem/IssueBits";
import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { ListChecks } from "components/ui/icons";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import { useCollection } from "hooks/useCollection";
import { PRIORITY } from "lib/labels";
import { formatDate } from "lib/format";
import { taskProgress } from "lib/progress";

export const Route = createFileRoute("/_authed/team_/$memberId/tasks")({
	head: () => ({ meta: [{ title: "Задачи сотрудника - GoDevFlow" }] }),
	component: MemberTasks,
});

const key = (value) =>
	String(value || "")
		.trim()
		.toLowerCase();

function MemberTasks() {
	const { memberId } = Route.useParams();
	const { items: members } = useCollection("TeamMember", { sort: "name" });
	const { items: tasks, loading } = useCollection("Task", {
		sort: "-created_date",
	});

	const member = members.find((item) => item.id === memberId);
	const mine = member
		? tasks.filter((task) => key(task.assignee_name) === key(member.name))
		: [];

	const activeCount = mine.filter((task) => task.status !== "done").length;
	const doneCount = mine.filter((task) => task.status === "done").length;

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center gap-2">
				<span className="chip-idle">Всего: {mine.length}</span>
				<span className="chip-info">В работе: {activeCount}</span>
				<span className="chip-ok">Готово: {doneCount}</span>
			</div>

			{loading ? (
				<div className="space-y-2">
					{[0, 1, 2, 3].map((row) => (
						<div
							key={row}
							className="h-12 animate-pulse rounded-xl bg-muted/60"
						/>
					))}
				</div>
			) : mine.length === 0 ? (
				<EmptyState
					icon={ListChecks}
					title="Задач нет"
					hint="На этого сотрудника пока не назначено ни одной задачи."
				/>
			) : (
				<div className="panel divide-y divide-border/60 overflow-hidden">
					{mine.map((task) => (
						<div
							key={task.id}
							className="flex flex-wrap items-center gap-3 px-4 py-2.5"
						>
							<Link
								to="/tasks/$taskId"
								params={{ taskId: task.id }}
								className="min-w-0 flex-1 transition hover:text-accent"
							>
								<span className="block truncate text-[12.5px] font-medium">
									{task.title}
								</span>
								<span className="block truncate text-[10.5px] text-muted-foreground">
									{task.project_name || "без проекта"} ·{" "}
									{task.sprint || "вне спринта"}
								</span>
							</Link>
							<StatusChip
								map={PRIORITY}
								value={task.priority}
								className="hidden shrink-0 px-1.5 py-0.5 text-[9.5px] sm:inline-flex"
							/>
							<span className="num hidden w-16 shrink-0 text-[10.5px] text-muted-foreground sm:block">
								{task.due_date
									? formatDate(task.due_date, "d MMM")
									: "-"}
							</span>
							<span className="hidden w-20 shrink-0 items-center gap-1.5 md:flex">
								<span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
									<span
										className="status-info block h-full rounded-full"
										style={{
											width: `${taskProgress(task)}%`,
										}}
									/>
								</span>
								<span className="num text-[9.5px] text-muted-foreground">
									{taskProgress(task)}%
								</span>
							</span>
							<StatusLozenge status={task.status} />
						</div>
					))}
				</div>
			)}
		</div>
	);
}