import * as Menu from "components/ui/popup";
import {
	ArrowDown,
	ArrowUp,
	ArrowUpDown,
	Check,
	Columns3,
} from "components/ui/icons";
import { cn } from "lib/utils";
import { useState } from "react";

export const COLUMNS = [
	{
		id: "title",
		label: "Задача",
		sort: (t) => (t.issue_key || "") + t.title,
		fixed: true,
		width: "minmax(240px,2.4fr)",
	},
	{
		id: "assignee",
		label: "Исполнитель",
		sort: (t) => t.assignee_name || "я",
		width: "minmax(170px,1fr)",
	},
	{
		id: "reporter",
		label: "Автор",
		sort: (t) => t.reporter_name || "",
		width: "minmax(150px,0.9fr)",
	},
	{
		id: "priority",
		label: "Приоритет",
		sort: (t) =>
			({ critical: 0, high: 1, medium: 2, low: 3 })[t.priority] ?? 4,
		width: "130px",
	},
	{
		id: "status",
		label: "Статус",
		sort: (t) =>
			[
				"backlog",
				"todo",
				"in_progress",
				"review",
				"testing",
				"done",
			].indexOf(t.status),
		width: "160px",
	},
	{
		id: "sprint",
		label: "Спринт",
		sort: (t) => t.sprint || "",
		width: "120px",
	},
	{
		id: "points",
		label: "SP",
		sort: (t) => t.story_points ?? -1,
		width: "64px",
		align: "right",
	},
	{
		id: "created",
		label: "Создано",
		sort: (t) => t.created_date || "",
		width: "150px",
	},
	{
		id: "updated",
		label: "Обновлено",
		sort: (t) => t.updated_date || "",
		width: "150px",
	},
	{
		id: "due",
		label: "Срок",
		sort: (t) => t.due_date || "9999",
		width: "150px",
	},
];

export const DEFAULT_COLUMNS = [
	"title",
	"assignee",
	"reporter",
	"priority",
	"status",
	"created",
	"updated",
	"due",
];

export function SortHeader({ column, sort, onSort }) {
	const active = sort.id === column.id;
	const Icon = !active
		? ArrowUpDown
		: sort.dir === "asc"
			? ArrowUp
			: ArrowDown;
	return (
		<button
			type="button"
			onClick={() => onSort(column.id)}
			className={cn(
				"group/sort inline-flex h-full w-full items-center gap-1.5 text-left",
				column.align === "right" && "justify-end",
			)}
			aria-label={`${column.label}: сортировать ${active && sort.dir === "asc" ? "по убыванию" : "по возрастанию"}`}
		>
			<span>{column.label}</span>
			<Icon
				aria-hidden="true"
				className={cn(
					"h-3 w-3 shrink-0",
					active
						? "text-foreground"
						: "opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60",
				)}
			/>
		</button>
	);
}

export function ColumnsMenu({ visible, onToggle, onReset }) {
	return (
		<Menu.Root>
			<Menu.Trigger asChild>
				<button
					type="button"
					aria-label="Настроить столбцы"
					title="Настроить столбцы"
					className="gdf-icon-btn h-9 w-9"
				>
					<Columns3 className="h-4 w-4" />
				</button>
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content
					align="end"
					sideOffset={6}
					className="z-50 w-56 p-1.5 text-foreground outline-none"
				>
					<Menu.Label className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
						Столбцы
					</Menu.Label>
					{COLUMNS.filter((column) => !column.fixed).map((column) => (
						<Menu.CheckboxItem
							key={column.id}
							checked={visible.includes(column.id)}
							onCheckedChange={() => onToggle(column.id)}
							onSelect={(event) => event.preventDefault()}
							className="gdf-menu-item"
						>
							<span className="grid h-4 w-4 place-items-center rounded-[4px] border border-foreground/30">
								<Menu.ItemIndicator>
									<Check className="h-3 w-3" />
								</Menu.ItemIndicator>
							</span>
							{column.label}
						</Menu.CheckboxItem>
					))}
					<Menu.Separator className="mx-3 my-1 h-px bg-foreground/10" />
					<Menu.Item className="gdf-menu-item" onSelect={onReset}>
						Вернуть по умолчанию
					</Menu.Item>
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}

export function InlineSelect({
	value,
	options,
	onChange,
	label,
	renderValue,
	disabled,
}) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const change = async (next) => {
		if (busy) return;
		setBusy(true);
		setError("");
		try {
			await onChange(next);
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};
	return (
		<div>
			<Menu.Root>
				<Menu.Trigger asChild disabled={disabled || busy}>
					<button
						type="button"
						aria-label={label}
						className="jira-cell-trigger flex h-8 w-full min-w-0 items-center gap-2 rounded-[6px] px-1.5 text-left"
					>
						{renderValue(value)}
					</button>
				</Menu.Trigger>
				<Menu.Portal>
					<Menu.Content
						align="start"
						sideOffset={4}
						className="z-50 max-h-[320px] w-56 overflow-y-auto p-1.5 text-foreground outline-none"
					>
						<Menu.RadioGroup
							value={value ?? ""}
							onValueChange={change}
						>
							{options.map((option) => (
								<Menu.RadioItem
									key={option.value}
									value={option.value}
									className="gdf-menu-item"
								>
									<span className="min-w-0 flex-1 truncate">
										{option.node || option.label}
									</span>
									<Menu.ItemIndicator>
										<Check className="h-3.5 w-3.5" />
									</Menu.ItemIndicator>
								</Menu.RadioItem>
							))}
						</Menu.RadioGroup>
					</Menu.Content>
				</Menu.Portal>
			</Menu.Root>
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}