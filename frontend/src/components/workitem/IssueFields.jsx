import {
	ISSUE_TYPES,
	PRIORITIES,
	PriorityIcon,
	STATUS_CATEGORY,
	StatusLozenge,
	Avatar,
} from "components/workitem/IssueBits";
import { FieldRow, InlineSelect, InlineText, PersonSelect } from "components/workitem/InlineField";
import { formatDate } from "lib/format";

const toOptions = (map) =>
	Object.entries(map).map(([value, item]) => ({ value, label: item.label }));

export default function IssueFields({ task, members, onChange }) {
	return (
		<aside className="space-y-4">
			<InlineSelect
				label="Статус"
				value={task.status || "todo"}
				options={toOptions(STATUS_CATEGORY).map((option) => ({
					...option,
					node: <StatusLozenge status={option.value} />,
				}))}
				onChange={(status) => onChange({ status })}
				renderValue={(current) => (
					<span className="ds-btn ds-btn-default pointer-events-none">
						{current?.label || "К выполнению"}
					</span>
				)}
			/>
			<section className="ds-details">
				<div className="ds-details-head">Сведения</div>
				<dl className="ds-details-body">
					<FieldRow label="Исполнитель">
						<PersonSelect
							label="Исполнитель"
							value={task.assignee_name}
							members={members}
							onChange={(assignee_name) =>
								onChange({ assignee_name: assignee_name || null })
							}
						/>
					</FieldRow>
					<FieldRow label="Автор">
						<span className="flex items-center gap-2 py-1 text-[14px]">
							<Avatar name={task.reporter_name} size={24} />
							{task.reporter_name || "—"}
						</span>
					</FieldRow>
					<FieldRow label="Тип">
						<InlineSelect
							label="Тип"
							value={task.type || "task"}
							options={toOptions(ISSUE_TYPES)}
							onChange={(type) => onChange({ type })}
						/>
					</FieldRow>
					<FieldRow label="Приоритет">
						<InlineSelect
							label="Приоритет"
							value={task.priority || "medium"}
							options={toOptions(PRIORITIES).map((o) => ({
								...o,
								node: (
									<span className="flex items-center gap-2">
										<PriorityIcon priority={o.value} />
										{o.label}
									</span>
								),
							}))}
							onChange={(priority) => onChange({ priority })}
							renderValue={(c) => (
								<span className="flex items-center gap-2">
									<PriorityIcon priority={c?.value} />
									{c?.label}
								</span>
							)}
						/>
					</FieldRow>
					<FieldRow label="Story points">
						<InlineText
							label="Story points"
							type="number"
							value={task.story_points == null ? "" : String(task.story_points)}
							onSave={(v) => onChange({ story_points: v === "" ? null : Number(v) })}
						/>
					</FieldRow>
					<FieldRow label="Спринт">
						<span className="py-1 text-[14px]">{task.sprint || "Бэклог"}</span>
					</FieldRow>
					<FieldRow label="Эпик">
						<span className="py-1 text-[14px]">
							{task.epic ? <span className="chip-idle">{task.epic}</span> : "Нет"}
						</span>
					</FieldRow>
					<FieldRow label="Проект">
						<span className="py-1 text-[14px]">{task.project_name || "—"}</span>
					</FieldRow>
					<FieldRow label="Срок">
						<InlineText
							label="Срок"
							type="date"
							value={task.due_date?.slice(0, 10) || ""}
							onSave={(v) => onChange({ due_date: v || null })}
						/>
					</FieldRow>
					<FieldRow label="Оценка">
						<span className="py-1 text-[14px]">
							{task.estimate_hours ?? 0} ч · затрачено {task.spent_hours ?? 0} ч
						</span>
					</FieldRow>
				</dl>
			</section>
			<p className="text-[12px] text-[var(--ds-text-subtlest)]">
				Создана {formatDate(task.created_date)}
				{task.updated_date ? ` · обновлена ${formatDate(task.updated_date)}` : ""}
			</p>
		</aside>
	);
}
