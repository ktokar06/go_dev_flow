import { useMemo, useState } from "react";
import {
	defineRoute as createFileRoute,
	Link,
	useNavigate,
} from "lib/navigation";
import { ChevronDown, ChevronRight, Plus, Search } from "components/ui/icons";
import {
	Avatar,
	IssueTypeIcon,
	PriorityIcon,
	StatusLozenge,
} from "components/workitem/IssueBits";
import { useCollection } from "hooks/useCollection";
import { useTaskScope } from "hooks/useTaskScope";
import { createRecord, updateRecord } from "lib/records";

export const Route = createFileRoute("/_authed/tasks/backlog")({
	head: () => ({ meta: [{ title: "Бэклог - GoDevFlow" }] }),
	component: BacklogPage,
});

function BacklogPage() {
	const goCreate = useNavigate();
	const [query, setQuery] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const { visible, reload, setItems } = useTaskScope();
	const { items: sprints, reload: reloadSprints } = useCollection("Sprint", {
		sort: "-created_date",
	});
	const filtered = useMemo(
		() =>
			visible.filter((task) =>
				`${task.issue_key || ""} ${task.title} ${task.assignee_name || ""}`
					.toLowerCase()
					.includes(query.toLowerCase()),
			),
		[visible, query],
	);
	const sprintNames = useMemo(
		() => [
			...new Set([
				...sprints
					.filter((sprint) => sprint.status !== "closed")
					.map((sprint) => sprint.name),
				...filtered
					.map((task) => task.sprint)
					.filter((name) => name && name !== "Backlog"),
			]),
		],
		[sprints, filtered],
	);
	const backlog = filtered.filter(
		(task) =>
			!task.sprint ||
			task.sprint === "Backlog" ||
			!sprintNames.includes(task.sprint),
	);

	const moveTo = async (task, sprint) => {
		setBusy(true);
		setError("");
		try {
			await updateRecord("Task", task.id, { sprint_id: sprint || null });
			await reload();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};
	const createSprint = async () => {
		await createRecord("Sprint", {
			name: `Sprint ${26 + sprints.length}`,
			status: "planning",
			goal: "",
			start_date: new Date().toISOString().slice(0, 10),
			end_date: new Date(Date.now() + 12096e5).toISOString().slice(0, 10),
		});
		await reloadSprints();
	};

	return (
		<div className="space-y-6">
			{error && (
				<p role="alert" className="text-destructive">
					{error}
				</p>
			)}
			<section className="panel space-y-3">
				<h2 className="font-semibold">Назначение спринта</h2>
				{filtered.map((task) => (
					<label
						key={task.id}
						className="flex flex-wrap items-center justify-between gap-2 text-sm"
					>
						<span>{task.title}</span>
						<select
							className="rounded border p-2"
							disabled={busy}
							value={task.sprint_id || ""}
							onChange={(event) =>
								void moveTo(task, event.target.value)
							}
						>
							<option value="">Без спринта</option>
							{sprints
								.filter(
									(sprint) =>
										sprint.project_id === task.project_id &&
										sprint.status !== "closed",
								)
								.map((sprint) => (
									<option key={sprint.id} value={sprint.id}>
										{sprint.name}
									</option>
								))}
						</select>
					</label>
				))}
			</section>
			<div className="flex flex-wrap items-center gap-3">
				<label className="search-field flex h-9 w-56 items-center gap-2 px-3">
					<Search className="h-3.5 w-3.5 text-muted-foreground" />
					<input
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder="Поиск в бэклоге"
						className="w-full bg-transparent text-[13px] outline-none"
					/>
				</label>
				<button
					type="button"
					onClick={() => goCreate({ to: "/tasks/new" })}
					className="ml-auto inline-flex items-center gap-1.5 text-[13px] font-semibold"
				>
					<Plus className="h-3.5 w-3.5" /> Создать задачу
				</button>
			</div>
			{sprintNames.map((name) => {
				const sprint = sprints.find((item) => item.name === name);
				const items = filtered.filter((task) => task.sprint === name);
				return (
					<IssueSection
						key={name}
						title={name}
						meta={
							sprint
								? `${sprint.start_date || ""} – ${sprint.end_date || ""}`
								: ""
						}
						goal={sprint?.goal}
						items={items}
						actionLabel={null}
						onAction={(task) => moveTo(task, "Backlog")}
						extra={
							sprint && sprint.status !== "active" ? (
								<button
									type="button"
									onClick={async () => {
										await updateRecord(
											"Sprint",
											sprint.id,
											{
												status: "active",
											},
										);
										await reloadSprints();
									}}
									className="text-[13px] font-semibold"
								>
									Начать спринт
								</button>
							) : (
								<span className="text-[12px] text-muted-foreground">
									Активный
								</span>
							)
						}
					/>
				);
			})}
			<IssueSection
				title="Бэклог"
				items={backlog}
				actionLabel={null}
				onAction={(task) =>
					sprintNames[0] && moveTo(task, sprintNames[0])
				}
				extra={
					<button
						type="button"
						onClick={createSprint}
						className="text-[13px] font-semibold"
					>
						Создать спринт
					</button>
				}
			/>
		</div>
	);
}

function IssueSection({
	title,
	meta,
	goal,
	items,
	extra,
	actionLabel,
	onAction,
}) {
	const [open, setOpen] = useState(true);
	const points = items.reduce(
		(sum, task) => sum + Number(task.story_points || 0),
		0,
	);
	return (
		<section className="jira-section rounded-[10px] bg-[#f1f2f4] p-2">
			<header className="flex flex-wrap items-center gap-3 px-2 py-1.5">
				<button
					type="button"
					onClick={() => setOpen(!open)}
					className="inline-flex items-center gap-1.5 text-[14px] font-semibold"
				>
					{open ? (
						<ChevronDown className="h-4 w-4" />
					) : (
						<ChevronRight className="h-4 w-4" />
					)}
					{title}
				</button>
				{meta && (
					<span className="text-[12px] text-muted-foreground">
						{meta}
					</span>
				)}
				<span className="text-[12px] text-muted-foreground">
					{items.length} задач · {points} SP
				</span>
				<span className="ml-auto">{extra}</span>
			</header>
			{goal && open && (
				<p className="px-8 pb-2 text-[12px] text-muted-foreground">
					{goal}
				</p>
			)}
			{open && (
				<div className="jira-rows overflow-hidden rounded-[6px] bg-white">
					{items.length ? (
						items.map((task) => (
							<div
								key={task.id}
								className="group flex items-center gap-3 border-b border-[#dfe1e6] px-3 py-2 last:border-b-0"
							>
								<IssueTypeIcon type={task.type} />
								<Link
									to="/tasks/$taskId"
									params={{ taskId: task.id }}
									className="num w-16 shrink-0 text-[12px] text-muted-foreground"
								>
									{task.issue_key}
								</Link>
								<Link
									to="/tasks/$taskId"
									params={{ taskId: task.id }}
									className="min-w-0 flex-1 truncate text-[13.5px]"
								>
									{task.title}
								</Link>
								{task.epic && (
									<span className="hidden rounded-[3px] bg-[#ece6f2] px-1.5 py-0.5 text-[11px] font-medium text-[#5a4a6b] md:inline">
										{task.epic}
									</span>
								)}
								{actionLabel && (
									<button
										type="button"
										onClick={() => onAction(task)}
										className="hidden text-[12px] text-muted-foreground group-hover:inline"
									>
										{actionLabel}
									</button>
								)}
								<StatusLozenge status={task.status} />
								<span className="num grid h-5 min-w-5 place-items-center rounded-full bg-[#f1f2f4] px-1.5 text-[11px]">
									{task.story_points ?? "–"}
								</span>
								<PriorityIcon priority={task.priority} />
								<Avatar name={task.assignee_name} size={24} />
							</div>
						))
					) : (
						<p className="px-3 py-6 text-center text-[13px] text-muted-foreground">
							Перенесите сюда задачи для планирования
						</p>
					)}
				</div>
			)}
		</section>
	);
}