import { useRef, useState } from "react";
import { cn } from "lib/utils";
import {
	BOARD_COLUMNS,
	IssueCard,
	STATUS_CATEGORY,
} from "components/workitem/IssueBits";

const taskColumns = BOARD_COLUMNS.map((key) => ({
	key,
	label: STATUS_CATEGORY[key].label,
}));

export function TaskBoard({ items, onMove }) {
	return (
		<KanbanBoard
			columns={taskColumns}
			items={items.filter((task) => task.status !== "backlog")}
			statusOf={(task) => task.status || "todo"}
			onMove={onMove}
			columnsClassName="jira-board grid-cols-[repeat(5,minmax(220px,1fr))]"
			renderCard={(task) => <IssueCard task={task} />}
		/>
	);
}

export default function KanbanBoard({
	columns,
	items,
	statusOf,
	onMove,
	renderCard,
	readOnly = false,
	columnsClassName = "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6",
}) {
	const dragged = useRef(null);
	const pending = useRef(new Set());
	const [moving, setMoving] = useState([]);
	const [message, setMessage] = useState("");
	const move = async (item, status) => {
		if (
			readOnly ||
			statusOf(item) === status ||
			pending.current.has(item.id)
		)
			return;
		pending.current.add(item.id);
		setMoving([...pending.current]);
		try {
			await onMove(item, status);
			setMessage(
				`Статус изменён: ${columns.find((column) => column.key === status)?.label || status}`,
			);
		} catch (error) {
			setMessage(error.message || "Не удалось изменить статус.");
		} finally {
			pending.current.delete(item.id);
			setMoving([...pending.current]);
		}
	};
	return (
		<div
			role="region"
			aria-label="Доска задач"
			tabIndex={0}
			className="gdf-board scroll-thin -mx-1 overflow-x-auto px-1 pb-3"
		>
			<p role="status" className="text-sm">
				{message}
			</p>
			<div className={cn("grid gap-3", columnsClassName)}>
				{columns.map((column) => {
					const columnItems = items.filter(
						(item) => statusOf(item) === column.key,
					);
					return (
						<section
							key={column.key}
							className="jira-column min-h-[60vh] rounded-[10px] p-2"
							aria-label={column.label}
							onDragOver={(event) => {
								if (dragged.current) {
									event.preventDefault();
									event.dataTransfer.dropEffect = "move";
								}
							}}
							onDrop={(event) => {
								event.preventDefault();
								const item = items.find(
									(entry) => entry.id === dragged.current,
								);
								dragged.current = null;
								if (item) void move(item, column.key);
							}}
						>
							<h3 className="px-1 pb-2 text-xs font-semibold text-muted-foreground">
								{column.label}{" "}
								<span className="num ml-1">
									{columnItems.length}
								</span>
							</h3>
							<div className="min-h-[46px] space-y-2">
								{columnItems.map((item) => (
									<div
										key={item.id}
										draggable={
											!readOnly &&
											!moving.includes(item.id)
										}
										className="rounded-xl"
										onDragStart={(event) => {
											if (
												readOnly ||
												event.target.closest(
													"input, select, textarea, button",
												)
											) {
												event.preventDefault();
												return;
											}
											dragged.current = item.id;
											event.dataTransfer.effectAllowed =
												"move";
											event.dataTransfer.setData(
												"text/plain",
												item.id,
											);
										}}
										onDragEnd={() => {
											dragged.current = null;
										}}
									>
										{renderCard(item)}
									</div>
								))}
								{!columnItems.length && (
									<p className="px-2 py-3 text-center text-xs text-muted-foreground">
										{readOnly
											? "Нет задач"
											: "Перетащите задачу сюда"}
									</p>
								)}
							</div>
						</section>
					);
				})}
			</div>
		</div>
	);
}