import { Link } from "lib/navigation";
import {
	Bookmark,
	Bug,
	CheckSquare,
	ChevronDown,
	ChevronUp,
	ChevronsUp,
	Equal,
	Zap,
} from "components/ui/icons";
import { cn } from "lib/utils";

export const ISSUE_TYPES = {
	story: {
		label: "История",
		icon: Bookmark,
		className: "bg-[#2f4a2b] text-white",
	},
	task: {
		label: "Задача",
		icon: CheckSquare,
		className: "bg-[#2c3d55] text-white",
	},
	bug: { label: "Баг", icon: Bug, className: "bg-[#7a2e1c] text-white" },
	epic: { label: "Эпик", icon: Zap, className: "bg-[#5a4a6b] text-white" },
};

export const PRIORITIES = {
	critical: {
		label: "Критический",
		icon: ChevronsUp,
		className: "text-[#7a2e1c]",
	},
	high: { label: "Высокий", icon: ChevronUp, className: "text-[#a14a2a]" },
	medium: { label: "Средний", icon: Equal, className: "text-[#6b4c12]" },
	low: { label: "Низкий", icon: ChevronDown, className: "text-[#2c3d55]" },
};

export const STATUS_CATEGORY = {
	backlog: { label: "Бэклог", tone: "bg-[#f1f2f4] text-[#4a4943]" },
	todo: { label: "К выполнению", tone: "bg-[#f1f2f4] text-[#4a4943]" },
	in_progress: { label: "В работе", tone: "bg-[#e2e6ec] text-[#2c3d55]" },
	review: { label: "Code Review", tone: "bg-[#e2e6ec] text-[#2c3d55]" },
	testing: { label: "Тестирование", tone: "bg-[#f1e7d2] text-[#6b4c12]" },
	done: { label: "Готово", tone: "bg-[#e3ebdf] text-[#2f4a2b]" },
};

export const BOARD_COLUMNS = [
	"todo",
	"in_progress",
	"review",
	"testing",
	"done",
];

export function IssueTypeIcon({ type = "task", className }) {
	const meta = ISSUE_TYPES[type] || ISSUE_TYPES.task;
	const Icon = meta.icon;
	return (
		<span
			title={meta.label}
			className={cn(
				"grid h-4 w-4 shrink-0 place-items-center rounded-[3px]",
				meta.className,
				className,
			)}
		>
			<Icon className="h-2.5 w-2.5" strokeWidth={2.4} />
		</span>
	);
}

export function PriorityIcon({ priority = "medium", className }) {
	const meta = PRIORITIES[priority] || PRIORITIES.medium;
	const Icon = meta.icon;
	return (
		<Icon
			aria-label={meta.label}
			className={cn("h-4 w-4 shrink-0", meta.className, className)}
			strokeWidth={2.4}
		/>
	);
}

export function StatusLozenge({ status }) {
	const meta = STATUS_CATEGORY[status] || STATUS_CATEGORY.todo;
	return (
		<span
			className={cn(
				"inline-flex h-5 items-center rounded-[3px] px-1.5 text-[11px] font-semibold uppercase tracking-[.02em]",
				meta.tone,
			)}
		>
			{meta.label}
		</span>
	);
}

export function Avatar({ name, size = 24 }) {
	const initials = (name || "?")
		.split(" ")
		.map((part) => part[0])
		.join("")
		.slice(0, 2)
		.toUpperCase();
	return (
		<span
			title={name || "Не назначен"}
			style={{ width: size, height: size, fontSize: size * 0.4 }}
			className={cn(
				"grid shrink-0 place-items-center rounded-full font-semibold",
				name
					? "bg-[#111111] text-white"
					: "bg-[#f1f2f4] text-[#8a8983]",
			)}
		>
			{name ? initials : "?"}
		</span>
	);
}

export function IssueCard({ task }) {
	return (
		<Link
			to="/tasks/$taskId"
			params={{ taskId: task.id }}
			className="jira-card block rounded-[8px] bg-white p-3 shadow-[0_1px_1px_rgb(26_26_24/0.12),0_0_1px_rgb(26_26_24/0.2)]"
		>
			<p className="text-[13.5px] leading-snug text-foreground">
				{task.title}
			</p>
			{task.epic && (
				<span className="mt-2 inline-flex rounded-[3px] bg-[#ece6f2] px-1.5 py-0.5 text-[11px] font-medium text-[#5a4a6b]">
					{task.epic}
				</span>
			)}
			<div className="mt-3 flex items-center gap-2">
				<IssueTypeIcon type={task.type} />
				<span className="num text-[12px] text-muted-foreground">
					{task.issue_key}
				</span>
				<span className="ml-auto flex items-center gap-1.5">
					{task.story_points != null && (
						<span className="num grid h-5 min-w-5 place-items-center rounded-full bg-[#f1f2f4] px-1.5 text-[11px]">
							{task.story_points}
						</span>
					)}
					<PriorityIcon priority={task.priority} />
				</span>
			</div>
		</Link>
	);
}