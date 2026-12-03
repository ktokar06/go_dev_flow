import { useMemo, useState } from "react";
import { Plus, RotateCcw } from "components/ui/icons";
import IssueRow from "components/tasks/IssueRow";
import {
	COLUMNS,
	ColumnsMenu,
	DEFAULT_COLUMNS,
	SortHeader,
} from "components/tasks/IssueTableParts";
import { Spinner } from "components/common/States";

const COLS_KEY = "godevflow-issue-columns";

export default function IssueTable({
	tasks,
	total,
	members,
	onPatch,
	onBulk,
	onQuickCreate,
	quickCreateHint,
	onReload,
	savingIds,
	toolbar,
}) {
	const [visibleIds, setVisibleIds] = useState(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(COLS_KEY));
			return Array.isArray(saved)
				? COLUMNS.filter(
						(column) => column.fixed || saved.includes(column.id),
					).map((column) => column.id)
				: DEFAULT_COLUMNS;
		} catch {
			return DEFAULT_COLUMNS;
		}
	});
	const [sort, setSort] = useState({ id: "created", dir: "desc" });
	const [selected, setSelected] = useState(() => new Set());
	const [creating, setCreating] = useState(false);
	const [draft, setDraft] = useState("");
	const [busy, setBusy] = useState(false);
	const [actionError, setActionError] = useState("");

	const columns = COLUMNS.filter((column) => visibleIds.includes(column.id));
	const template = `44px ${columns.map((column) => column.width).join(" ")} 44px`;

	const rows = useMemo(() => {
		const column = COLUMNS.find((item) => item.id === sort.id);
		if (!column) return tasks;
		const factor = sort.dir === "asc" ? 1 : -1;
		return [...tasks].sort((a, b) => {
			const x = column.sort(a);
			const y = column.sort(b);
			return (
				(typeof x === "number"
					? x - y
					: String(x).localeCompare(String(y), "ru")) * factor
			);
		});
	}, [tasks, sort]);

	const saveColumns = (next) => {
		setVisibleIds(next);
		try {
			localStorage.setItem(COLS_KEY, JSON.stringify(next));
		} catch {
			return;
		}
	};
	const toggleColumn = (id) =>
		saveColumns(
			visibleIds.includes(id)
				? visibleIds.filter((item) => item !== id)
				: COLUMNS.map((c) => c.id).filter(
						(c) => c === id || visibleIds.includes(c),
					),
		);
	const onSort = (id) =>
		setSort((current) => ({
			id,
			dir: current.id === id && current.dir === "asc" ? "desc" : "asc",
		}));
	const toggle = (id) =>
		setSelected((current) => {
			const next = new Set(current);
			next.has(id) ? next.delete(id) : next.add(id);
			return next;
		});
	const allSelected =
		rows.length > 0 && rows.every((task) => selected.has(task.id));
	const ariaSort = (id) =>
		sort.id === id
			? sort.dir === "asc"
				? "ascending"
				: "descending"
			: "none";

	const submitDraft = async (event) => {
		event.preventDefault();
		if (!draft.trim() || busy) return;
		setBusy(true);
		setActionError("");
		try {
			await onQuickCreate(draft.trim());
			setDraft("");
		} catch (error) {
			setActionError(error.message);
		} finally {
			setBusy(false);
		}
	};

	const bulk = async (patch) => {
		if (busy) return;
		setBusy(true);
		setActionError("");
		try {
			await onBulk([...selected], patch);
			setSelected(new Set());
		} catch (error) {
			setActionError(error.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-3">
			{actionError && (
				<p role="alert" className="text-sm text-destructive">
					{actionError}
				</p>
			)}
			{toolbar !== false && (
				<div className="flex flex-wrap items-center gap-2">
					{toolbar}
					<div className="ml-auto flex items-center gap-1">
						<button
							type="button"
							onClick={onReload}
							aria-label="Обновить список"
							title="Обновить"
							className="gdf-icon-btn h-9 w-9"
						>
							<RotateCcw className="h-4 w-4" />
						</button>
						<ColumnsMenu
							visible={visibleIds}
							onToggle={toggleColumn}
							onReset={() => saveColumns(DEFAULT_COLUMNS)}
						/>
					</div>
				</div>
			)}

			{onBulk && selected.size > 0 && (
				<div
					role="toolbar"
					aria-label="Действия с выбранными"
					className="jira-bulk flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-[13px]"
				>
					<span className="font-semibold">
						Выбрано: {selected.size}
					</span>
					<button
						type="button"
						onClick={() => bulk({ status: "in_progress" })}
						className="font-medium"
					>
						В работу
					</button>
					<button
						type="button"
						onClick={() => bulk({ status: "done" })}
						className="font-medium"
					>
						Готово
					</button>
					<button
						type="button"
						onClick={() => bulk({ priority: "high" })}
						className="font-medium"
					>
						Высокий приоритет
					</button>
					<button
						type="button"
						onClick={() => setSelected(new Set())}
						className="ml-auto text-muted-foreground"
					>
						Снять выбор
					</button>
				</div>
			)}

			<div className="jira-table-wrap scroll-thin">
				<div
					role="grid"
					aria-rowcount={rows.length + 1}
					aria-label="Задачи"
					className="jira-table"
					style={{ "--cols": template }}
				>
					<div role="row" className="jira-tr jira-thead">
						<div
							role="columnheader"
							className="jira-th jira-td-check"
						>
							<input
								type="checkbox"
								disabled={!onBulk}
								checked={allSelected}
								onChange={() =>
									setSelected(
										allSelected
											? new Set()
											: new Set(
													rows.map((task) => task.id),
												),
									)
								}
								aria-label="Выбрать все"
								className="h-4 w-4 accent-[#1a1a18]"
							/>
						</div>
						{columns.map((column) => (
							<div
								key={column.id}
								role="columnheader"
								aria-sort={ariaSort(column.id)}
								className="jira-th"
							>
								<SortHeader
									column={column}
									sort={sort}
									onSort={onSort}
								/>
							</div>
						))}
						<div
							role="columnheader"
							className="jira-th jira-td-end"
							aria-label="Действия"
						/>
					</div>
					{rows.map((task) => (
						<IssueRow
							key={task.id}
							task={task}
							columns={columns}
							selected={selected.has(task.id)}
							onSelect={toggle}
							onPatch={onPatch}
							members={members}
							saving={savingIds.has(task.id)}
						/>
					))}
				</div>
				<div className="jira-tfoot flex flex-wrap items-center gap-3 px-3 py-2">
					{creating ? (
						<form
							onSubmit={submitDraft}
							className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
						>
							<label htmlFor="quick-create" className="sr-only">
								Название новой задачи
							</label>
							<input
								id="quick-create"
								autoFocus
								value={draft}
								onChange={(event) =>
									setDraft(event.target.value)
								}
								onKeyDown={(event) =>
									event.key === "Escape" &&
									(setCreating(false), setDraft(""))
								}
								placeholder="Что нужно сделать? Enter - создать, Esc - отмена"
								disabled={busy}
								className="h-9 min-w-0 flex-1 text-[14px]"
							/>
							<button
								type="submit"
								disabled={busy || !draft.trim()}
								className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold disabled:opacity-45"
							>
								{busy && <Spinner />} Создать
							</button>
							{quickCreateHint && (
								<p className="w-full text-xs text-muted-foreground">
									{quickCreateHint}
								</p>
							)}
						</form>
					) : (
						<button
							type="button"
							onClick={() => setCreating(true)}
							className="inline-flex min-h-9 items-center gap-1.5 text-[14px] text-muted-foreground hover:text-foreground"
						>
							<Plus className="h-4 w-4" /> Создать
						</button>
					)}
					<span className="num ml-auto text-[13px] text-muted-foreground">
						{rows.length} из {total ?? tasks.length}
					</span>
				</div>
			</div>
		</div>
	);
}