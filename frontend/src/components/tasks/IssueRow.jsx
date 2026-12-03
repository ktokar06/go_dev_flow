import { Link } from "lib/navigation";
import { Ban } from "components/ui/icons";
import {
	Avatar,
	IssueTypeIcon,
	PriorityIcon,
	PRIORITIES,
	StatusLozenge,
	STATUS_CATEGORY,
} from "components/workitem/IssueBits";
import { InlineSelect } from "components/tasks/IssueTableParts";
import { formatDate } from "lib/format";
import { cn } from "lib/utils";

const STATUS_OPTIONS = Object.entries(STATUS_CATEGORY).map(([value]) => ({
	value,
	node: <StatusLozenge status={value} />,
}));
const PRIORITY_OPTIONS = Object.entries(PRIORITIES).map(([value, meta]) => ({
	value,
	node: (
		<span className="flex items-center gap-2">
			<PriorityIcon priority={value} />
			{meta.label}
		</span>
	),
}));

function Person({ name, empty = "Не назначено" }) {
	return (
		<span className="flex min-w-0 items-center gap-2">
			<Avatar name={name} size={24} />
			<span
				className={cn(
					"truncate text-[14px]",
					!name && "text-muted-foreground",
				)}
			>
				{name || empty}
			</span>
		</span>
	);
}

const date = (value) => (value ? formatDate(value, "d MMM yyyy") : "-");

export default function IssueRow({
	task,
	columns,
	selected,
	onSelect,
	onPatch,
	members,
	saving,
}) {
	const memberOptions = [
		{ value: "", node: <Person name="" /> },
		...members.map((m) => ({
			value: m.id,
			node: <Person name={m.name} />,
		})),
	];

	const cell = (id) => {
		switch (id) {
			case "title":
				return (
					<div className="flex min-w-0 items-center gap-2.5">
						<IssueTypeIcon type={task.type || task.issue_type} />
						<Link
							to="/tasks/$taskId"
							params={{ taskId: task.id }}
							className="jira-key num shrink-0 text-[13px]"
						>
							{task.issue_key || "TASK"}
						</Link>
						<Link
							to="/tasks/$taskId"
							params={{ taskId: task.id }}
							className="block min-w-0 truncate text-[14px] text-foreground"
						>
							{task.title}
						</Link>
						{task.blocked && (
							<span
								title="Заблокирована"
								className="chip-risk shrink-0 px-1.5 py-0"
							>
								<Ban aria-hidden="true" className="h-3 w-3" />
								<span className="sr-only">Заблокирована</span>
							</span>
						)}
					</div>
				);
			case "assignee":
				if (!onPatch) return <Person name={task.assignee_name} />;
				return (
					<InlineSelect
						label={`Исполнитель ${task.issue_key}`}
						value={task.assignee_id || ""}
						options={memberOptions}
						onChange={(v) =>
							onPatch(task, { assignee_id: v || null })
						}
						renderValue={(v) => (
							<Person
								name={
									members.find((member) => member.id === v)
										?.name
								}
							/>
						)}
						disabled={saving}
					/>
				);
			case "reporter":
				return <Person name={task.reporter_name} empty="-" />;
			case "priority":
				if (!onPatch)
					return (
						<span className="flex items-center gap-2 text-sm">
							<PriorityIcon priority={task.priority} />
							{PRIORITIES[task.priority]?.label || task.priority}
						</span>
					);
				return (
					<InlineSelect
						label={`Приоритет ${task.issue_key}`}
						value={task.priority || "medium"}
						options={PRIORITY_OPTIONS}
						onChange={(v) => onPatch(task, { priority: v })}
						renderValue={(v) => (
							<span className="flex items-center gap-1.5 text-[14px]">
								<PriorityIcon priority={v} />
								{PRIORITIES[v]?.label}
							</span>
						)}
						disabled={saving}
					/>
				);
			case "status":
				if (!onPatch) return <StatusLozenge status={task.status} />;
				return (
					<InlineSelect
						label={`Статус ${task.issue_key}`}
						value={task.status || "todo"}
						options={STATUS_OPTIONS}
						onChange={(v) => onPatch(task, { status: v })}
						renderValue={(v) => <StatusLozenge status={v} />}
						disabled={saving}
					/>
				);
			case "sprint":
				return (
					<span className="truncate text-[14px] text-muted-foreground">
						{task.sprint || "-"}
					</span>
				);
			case "points":
				return (
					<span className="num block text-right text-[13px]">
						{task.story_points ?? "-"}
					</span>
				);
			case "created":
				return (
					<span className="num text-[13px] text-muted-foreground">
						{date(task.created_date)}
					</span>
				);
			case "updated":
				return (
					<span className="num text-[13px] text-muted-foreground">
						{date(task.updated_date)}
					</span>
				);
			case "due": {
				const overdue =
					task.due_date &&
					task.status !== "done" &&
					new Date(task.due_date) <
						new Date(new Date().toDateString());
				return (
					<span
						className={cn(
							"num text-[13px]",
							overdue
								? "status-danger-text font-medium"
								: "text-muted-foreground",
						)}
					>
						{date(task.due_date)}
					</span>
				);
			}
			default:
				return null;
		}
	};

	return (
		<div
			role="row"
			aria-selected={selected}
			className={cn(
				"jira-tr",
				selected && "is-selected",
				saving && "opacity-60",
			)}
		>
			<div role="gridcell" className="jira-td jira-td-check">
				<input
					type="checkbox"
					disabled={!onPatch}
					checked={selected}
					onChange={() => onSelect(task.id)}
					aria-label={`Выбрать ${task.issue_key}`}
					className="h-4 w-4 accent-[#1a1a18]"
				/>
			</div>
			{columns.map((column) => (
				<div
					key={column.id}
					role="gridcell"
					className={cn(
						"jira-td",
						column.id === "title" && "jira-td-title",
					)}
				>
					{cell(column.id)}
				</div>
			))}
			<div role="gridcell" className="jira-td jira-td-end" />
		</div>
	);
}