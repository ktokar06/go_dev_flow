import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { Plus } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import ScopeFilters from "components/board/ScopeFilters";
import { useTaskScope } from "hooks/useTaskScope";
import { PRIORITY, TASK_STATUS, TASK_STATUS_ORDER } from "lib/labels";
import { ratio } from "lib/format";

export const Route = createFileRoute("/_authed/tasks/summary")({
	head: () => ({ meta: [{ title: "Сводка по задачам - GoDevFlow" }] }),
	component: SummaryPage,
});

function Tile({ label, value, hint }) {
	return (
		<div className="rounded-xl border border-border/70 bg-card px-3 py-2.5">
			<p className="eyebrow">{label}</p>
			<p className="num mt-1 text-[19px] font-semibold leading-none">
				{value}
			</p>
			{hint && (
				<p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>
			)}
		</div>
	);
}

function SummaryPage() {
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
	const total = visible.length;
	const now = Date.now();

	const overdue = visible.filter(
		(task) =>
			task.due_date &&
			task.status !== "done" &&
			new Date(task.due_date).getTime() < now,
	).length;
	const done = visible.filter((task) => task.status === "done").length;
	const blocked = visible.filter((task) => task.blocked).length;

	const byAssignee = members
		.map((member) => {
			const own = visible.filter(
				(task) => task.assignee_name === member.name,
			);
			return {
				name: member.name,
				total: own.length,
				done: own.filter((task) => task.status === "done").length,
			};
		})
		.filter((row) => row.total > 0)
		.sort((a, b) => b.total - a.total);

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
				/>
				<ActionButton onClick={() => goCreate({ to: "/tasks/new" })}>
					<Plus className="h-3.5 w-3.5" />
					Новая задача
				</ActionButton>
			</div>

			{loading ? (
				<div className="h-56 animate-pulse rounded-2xl bg-muted/60" />
			) : total === 0 ? (
				<EmptyState
					title="Сводка пуста"
					hint="Создайте задачи или измените фильтры."
				/>
			) : (
				<>
					<div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
						<Tile label="Всего задач" value={total} />
						<Tile
							label="Готово"
							value={done}
							hint={`${ratio(done, total)}% от всех`}
						/>
						<Tile
							label="В работе"
							value={
								visible.filter(
									(task) => task.status === "in_progress",
								).length
							}
						/>
						<Tile
							label="Просрочено"
							value={overdue}
							hint="срок прошёл, статус не «Готово»"
						/>
						<Tile label="Заблокировано" value={blocked} />
					</div>

					<div className="grid gap-3 lg:grid-cols-2">
						<section className="panel p-4">
							<h3 className="text-[13px] font-semibold">
								По статусам
							</h3>
							<div className="mt-2.5 space-y-2">
								{TASK_STATUS_ORDER.map((key) => {
									const count = visible.filter(
										(task) => task.status === key,
									).length;
									return (
										<div key={key}>
											<div className="flex items-center justify-between text-[11px]">
												<span className="text-muted-foreground">
													{TASK_STATUS[key].label}
												</span>
												<span className="num">
													{count}
												</span>
											</div>
											<div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
												<div
													className="status-info h-full rounded-full"
													style={{
														width: `${ratio(count, total)}%`,
													}}
												/>
											</div>
										</div>
									);
								})}
							</div>
						</section>

						<section className="panel p-4">
							<h3 className="text-[13px] font-semibold">
								По приоритетам
							</h3>
							<div className="mt-2.5 grid grid-cols-2 gap-2">
								{Object.entries(PRIORITY).map(([key, item]) => {
									const count = visible.filter(
										(task) => task.priority === key,
									).length;
									return (
										<Tile
											key={key}
											label={item.label}
											value={count}
										/>
									);
								})}
							</div>
						</section>
					</div>

					<section className="panel overflow-hidden">
						<div className="px-4 py-3">
							<h3 className="text-[13px] font-semibold">
								Загрузка исполнителей
							</h3>
						</div>
						{byAssignee.length === 0 ? (
							<p className="px-4 pb-4 text-[11.5px] text-muted-foreground">
								Задачи пока никому не назначены.
							</p>
						) : (
							<div className="divide-y divide-border/60">
								{byAssignee.map((row) => (
									<div
										key={row.name}
										className="flex items-center gap-3 px-4 py-2"
									>
										<span className="min-w-0 flex-1 truncate text-[12px]">
											{row.name}
										</span>
										<span className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
											<span
												className="status-success block h-full rounded-full"
												style={{
													width: `${ratio(row.done, row.total)}%`,
												}}
											/>
										</span>
										<span className="num w-16 shrink-0 text-right text-[10.5px] text-muted-foreground">
											{row.done}/{row.total}
										</span>
									</div>
								))}
							</div>
						)}
					</section>
				</>
			)}
		</div>
	);
}