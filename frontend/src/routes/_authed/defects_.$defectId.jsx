import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { Bug } from "components/ui/icons";
import { toast } from "lib/toast";
import StatusChip from "components/common/StatusChip";
import EmptyState from "components/common/EmptyState";
import AttachmentList from "components/files/AttachmentList";
import AttachmentPicker from "components/files/AttachmentPicker";
import { ErrorState, LoadingState } from "components/common/States";
import IssueActivity from "components/workitem/IssueActivity";
import DetailSection from "components/workitem/DetailSection";
import {
	FieldRow,
	InlineSelect,
	InlineText,
	PersonSelect,
} from "components/workitem/InlineField";
import { Avatar } from "components/workitem/IssueBits";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { createRecord, updateRecord } from "lib/records";
import { DEFECT_SEVERITY, DEFECT_STATUS, STREAM } from "lib/labels";
import { formatDate } from "lib/format";

export const Route = createFileRoute("/_authed/defects_/$defectId")({
	head: () => ({ meta: [{ title: "Дефект - GoDevFlow" }] }),
	component: DefectPage,
});

const toOptions = (map) =>
	Object.entries(map).map(([value, item]) => ({ value, label: item.label }));

function DefectPage() {
	const { defectId } = Route.useParams();
	const { user } = useAuth();
	const author = user?.full_name || user?.email || "Участник команды";
	const filter = { defect_id: defectId };
	const defects = useCollection("Defect", { id: defectId });
	const { items: tasks } = useCollection("Task", { sort: "-created_date" });
	const { items: projects } = useCollection("Project", { sort: "name" });
	const { items: members } = useCollection("TeamMember", { sort: "name" });
	const { items: cases } = useCollection("TestCase", { sort: "code" });
	const historyData = useCollection("DefectHistory", {
		filter: { defect_id: defectId },
		filterKey: defectId,
	});
	const { items: comments, reload: reloadComments } = useCollection(
		"DefectComment",
		{
			filter,
			filterKey: defectId,
		},
	);

	const defect = defects.items.find((item) => item.id === defectId);

	if (defects.loading)
		return <LoadingState rows={6} label="Загружаем дефект…" />;
	if (defects.error)
		return (
			<ErrorState
				title="Не удалось загрузить дефект"
				error={defects.error}
				onRetry={defects.retry}
			/>
		);
	if (!defect)
		return (
			<EmptyState
				icon={Bug}
				title="Дефект не найден"
				hint="Возможно, он был удалён или ссылка устарела."
				action={
					<Link to="/defects" className="ds-btn ds-btn-default">
						К дефектам
					</Link>
				}
			/>
		);

	const change = async (patch) => {
		const previous = defects.items;
		const next = { ...patch, updated_date: new Date().toISOString() };
		defects.setItems((items) =>
			items.map((item) =>
				item.id === defect.id ? { ...item, ...next } : item,
			),
		);
		try {
			await updateRecord("Defect", defect.id, next);
		} catch (error) {
			defects.setItems(previous);
			toast.error(`Не сохранено: ${error?.message || "ошибка сервера"}`);
		}
	};
	const comment = async (body) => {
		await createRecord("DefectComment", {
			defect_id: defect.id,
			author_name: author,
			body,
		});
		await reloadComments();
	};

	const project = projects.find((item) => item.id === defect.project_id);
	const linked = tasks.find((task) => task.id === defect.linked_task_id);
	const memberNames = members;

	return (
		<div className="space-y-5">
			<nav
				aria-label="Хлебные крошки"
				className="flex flex-wrap items-center gap-1.5 text-[14px] text-[var(--ds-text-subtle)]"
			>
				<Link to="/defects" className="jira-link">
					Дефекты
				</Link>
				<span>/</span>
				{project && (
					<>
						<Link
							to="/projects/$projectId"
							params={{ projectId: project.id }}
							className="jira-link"
						>
							{project.name}
						</Link>
						<span>/</span>
					</>
				)}
				<span className="inline-flex items-center gap-1.5">
					<span className="grid h-4 w-4 place-items-center rounded-[3px] bg-[#c9372c] text-white">
						<Bug className="h-2.5 w-2.5" />
					</span>
					<span className="num">
						{defect.issue_key ||
							`BUG-${defect.id.slice(0, 4).toUpperCase()}`}
					</span>
				</span>
			</nav>

			<div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
				<div className="min-w-0 space-y-6">
					<div>
						<h1 className="sr-only">{defect.title}</h1>
						<InlineText
							label="Название"
							value={defect.title}
							onSave={(title) =>
								title.trim() && change({ title: title.trim() })
							}
							className="!text-[24px] !font-semibold !leading-[28px]"
						/>
						<div className="mt-2 flex flex-wrap items-center gap-2">
							<StatusChip
								map={DEFECT_SEVERITY}
								value={defect.severity}
							/>
							{defect.build && (
								<span className="chip-idle">
									{defect.build}
								</span>
							)}
							{defect.environment && (
								<span className="chip-idle">
									{defect.environment}
								</span>
							)}
						</div>
					</div>

					<DetailSection
						title="Описание"
						hint="Кратко: что сломано и на что влияет."
						value={defect.description}
						placeholder="Например: при переводе по номеру телефона приложение зависает на шаге подтверждения."
						onSave={(description) => change({ description })}
					/>
					<DetailSection
						title="Предусловия"
						value={defect.preconditions}
						placeholder="Пользователь авторизован, версия 2.4.0-rc.3, stage."
						onSave={(preconditions) => change({ preconditions })}
					/>
					<DetailSection
						title="Шаги воспроизведения"
						hint="Каждый шаг с новой строки."
						value={defect.steps}
						placeholder={
							"1. Открыть «Переводы»\n2. Ввести номер +7 900 000-00-00\n3. Нажать «Продолжить»"
						}
						onSave={(steps) => change({ steps })}
					/>
					<DetailSection
						title="Тестовые данные"
						value={defect.test_data}
						placeholder={
							"Логин: qa.user@company.dev\nСумма: 1 500 ₽"
						}
						onSave={(test_data) => change({ test_data })}
						mono
					/>
					<div className="grid gap-6 md:grid-cols-2">
						<DetailSection
							title="Ожидаемый результат (ОР)"
							value={defect.expected}
							placeholder="Открывается экран подтверждения."
							onSave={(expected) => change({ expected })}
						/>
						<DetailSection
							title="Фактический результат (ФР)"
							value={defect.actual}
							placeholder="Бесконечная загрузка, ошибка 500 в консоли."
							onSave={(actual) => change({ actual })}
						/>
					</div>
					<DetailSection
						title="Отчёт"
						hint="Окружение, логи, стек, ссылки на запись экрана."
						value={defect.report}
						placeholder={
							"Браузер: Chrome 131, Android 14\nЛог: POST /transfers → 500, request_id …"
						}
						onSave={(report) => change({ report })}
						mono
					/>

					<section aria-label="Вложения">
						<AttachmentPicker
							attachments={defect.attachments || []}
							onChange={(attachments) => change({ attachments })}
						/>
						<AttachmentList
							attachments={defect.attachments || []}
						/>
					</section>
					<IssueActivity
						comments={comments}
						history={historyData.items}
						currentUser={author}
						onComment={comment}
					/>
				</div>

				<aside className="space-y-4">
					<InlineSelect
						label="Статус"
						value={defect.status || "open"}
						options={toOptions(DEFECT_STATUS).map((o) => ({
							...o,
							node: (
								<StatusChip
									map={DEFECT_STATUS}
									value={o.value}
								/>
							),
						}))}
						onChange={(status) => change({ status })}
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
									{defect.issue_key ||
										`BUG-${defect.id.slice(0, 4).toUpperCase()}`}
								</span>
							</FieldRow>
							<FieldRow label="Автор">
								<span className="flex items-center gap-2 py-1 text-[14px]">
									<Avatar
										name={defect.author_name}
										size={24}
									/>
									{defect.author_name || "-"}
								</span>
							</FieldRow>
							<FieldRow label="Исполнитель">
								<PersonSelect
									label="Исполнитель"
									value={defect.assignee_name}
									members={memberNames}
									onChange={(v) =>
										change({ assignee_name: v || null })
									}
								/>
							</FieldRow>
							<FieldRow label="Серьёзность">
								<InlineSelect
									label="Серьёзность"
									value={defect.severity || "minor"}
									options={toOptions(DEFECT_SEVERITY).map(
										(o) => ({
											...o,
											node: (
												<StatusChip
													map={DEFECT_SEVERITY}
													value={o.value}
												/>
											),
										}),
									)}
									onChange={(severity) =>
										change({ severity })
									}
									renderValue={(c) => (
										<StatusChip
											map={DEFECT_SEVERITY}
											value={c?.value}
										/>
									)}
								/>
							</FieldRow>
							<FieldRow label="Направление">
								<InlineSelect
									label="Направление"
									value={defect.stream || ""}
									options={[
										{ value: "", label: "Общий" },
										...toOptions(STREAM),
									]}
									onChange={(stream) =>
										change({ stream: stream || null })
									}
								/>
							</FieldRow>
							<FieldRow label="Проект">
								<InlineSelect
									label="Проект"
									value={defect.project_id || ""}
									searchable
									options={[
										{ value: "", label: "Без проекта" },
										...projects.map((p) => ({
											value: p.id,
											label: p.name,
										})),
									]}
									onChange={(v) =>
										change({ project_id: v || null })
									}
								/>
							</FieldRow>
							<FieldRow label="Сборка">
								<InlineText
									label="Сборка"
									value={defect.build || ""}
									placeholder="Например, 2.4.0-rc.3"
									onSave={(build) => change({ build })}
								/>
							</FieldRow>
							<FieldRow label="Окружение">
								<InlineSelect
									label="Окружение"
									value={defect.environment || ""}
									options={[
										{ value: "", label: "Не указано" },
										{ value: "dev", label: "dev" },
										{ value: "stage", label: "stage" },
										{
											value: "production",
											label: "production",
										},
									]}
									onChange={(v) =>
										change({ environment: v || null })
									}
								/>
							</FieldRow>
							<FieldRow label="Тест-кейс">
								<InlineSelect
									label="Тест-кейс"
									value={defect.test_case_code || ""}
									searchable
									options={[
										{ value: "", label: "Не связан" },
										...cases.map((c) => ({
											value: c.code,
											label: `${c.code} · ${c.title}`,
										})),
									]}
									onChange={(v) =>
										change({ test_case_code: v || null })
									}
								/>
							</FieldRow>
							<FieldRow label="Задача">
								<InlineSelect
									label="Связанная задача"
									value={defect.linked_task_id || ""}
									searchable
									options={[
										{ value: "", label: "Не связана" },
										...tasks.map((t) => ({
											value: t.id,
											label: `${t.issue_key} · ${t.title}`,
										})),
									]}
									onChange={(v) =>
										change({ linked_task_id: v || null })
									}
								/>
							</FieldRow>
						</dl>
					</section>
					{linked && (
						<Link
							to="/tasks/$taskId"
							params={{ taskId: linked.id }}
							className="jira-link text-[14px]"
						>
							Открыть задачу {linked.issue_key}
						</Link>
					)}
					<p className="text-[12px] text-[var(--ds-text-subtlest)]">
						Создан{" "}
						{formatDate(defect.created_date, "d MMM yyyy, HH:mm")}
						{defect.updated_date
							? ` · обновлён ${formatDate(defect.updated_date, "d MMM yyyy, HH:mm")}`
							: ""}
					</p>
				</aside>
			</div>
		</div>
	);
}