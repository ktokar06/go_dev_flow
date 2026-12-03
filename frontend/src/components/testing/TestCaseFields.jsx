import StatusChip from "components/common/StatusChip";
import {
	FieldRow,
	InlineSelect,
	PersonSelect,
} from "components/workitem/InlineField";
import { Avatar } from "components/workitem/IssueBits";
import { PRIORITY, STREAM, TEST_RESULT } from "lib/labels";
import { formatDate } from "lib/format";

const toOptions = (map) =>
	Object.entries(map).map(([value, item]) => ({ value, label: item.label }));
const TYPES = { manual: { label: "Ручной" }, automated: { label: "Автотест" } };

export default function TestCaseFields({
	testCase,
	projects,
	members,
	tasks,
	onChange,
}) {
	return (
		<aside className="space-y-4">
			<InlineSelect
				label="Результат"
				value={testCase.last_result || "not_run"}
				options={toOptions(TEST_RESULT).map((o) => ({
					...o,
					node: <StatusChip map={TEST_RESULT} value={o.value} />,
				}))}
				onChange={(last_result) => onChange({ last_result })}
				renderValue={(current) => (
					<span className="ds-btn ds-btn-default pointer-events-none">
						{current?.label}
					</span>
				)}
			/>
			<section className="ds-details">
				<div className="ds-details-head">Сведения</div>
				<dl className="ds-details-body">
					<FieldRow label="ID">
						<span className="num py-1 text-[14px]">
							{testCase.code}
						</span>
					</FieldRow>
					<FieldRow label="Исполнитель">
						<PersonSelect
							label="Исполнитель"
							value={testCase.assignee_name}
							members={members}
							onChange={(v) =>
								onChange({ assignee_name: v || null })
							}
						/>
					</FieldRow>
					<FieldRow label="Автор">
						<span className="flex items-center gap-2 py-1 text-[14px]">
							<Avatar name={testCase.author_name} size={24} />
							{testCase.author_name || "-"}
						</span>
					</FieldRow>
					<FieldRow label="Тип">
						<InlineSelect
							label="Тип"
							value={testCase.type || "manual"}
							options={toOptions(TYPES)}
							onChange={(type) => onChange({ type })}
						/>
					</FieldRow>
					<FieldRow label="Приоритет">
						<InlineSelect
							label="Приоритет"
							value={testCase.priority || "medium"}
							options={toOptions(PRIORITY)}
							onChange={(priority) => onChange({ priority })}
						/>
					</FieldRow>
					<FieldRow label="Направление">
						<InlineSelect
							label="Направление"
							value={testCase.stream || ""}
							options={[
								{ value: "", label: "Общий" },
								...toOptions(STREAM),
							]}
							onChange={(stream) =>
								onChange({ stream: stream || null })
							}
						/>
					</FieldRow>
					<FieldRow label="Проект">
						<InlineSelect
							label="Проект"
							value={testCase.project_id || ""}
							searchable
							options={[
								{ value: "", label: "Без проекта" },
								...projects.map((p) => ({
									value: p.id,
									label: p.name,
								})),
							]}
							onChange={(v) =>
								onChange({ project_id: v || null })
							}
						/>
					</FieldRow>
					<FieldRow label="Задача">
						<InlineSelect
							label="Проверяет задачу"
							value={testCase.linked_task_id || ""}
							searchable
							options={[
								{ value: "", label: "Не связан" },
								...tasks.map((t) => ({
									value: t.id,
									label: `${t.issue_key} · ${t.title}`,
								})),
							]}
							onChange={(v) =>
								onChange({ linked_task_id: v || null })
							}
						/>
					</FieldRow>
				</dl>
			</section>
			<p className="text-[12px] text-[var(--ds-text-subtlest)]">
				Создан {formatDate(testCase.created_date, "d MMM yyyy, HH:mm")}
				{testCase.updated_date
					? ` · обновлён ${formatDate(testCase.updated_date, "d MMM yyyy, HH:mm")}`
					: ""}
			</p>
		</aside>
	);
}