import { Link } from "lib/navigation";
import { Bug, ClipboardCheck as FlaskConical } from "components/ui/icons";
import StatusChip from "components/common/StatusChip";
import DetailSection from "components/workitem/DetailSection";
import IssueActivity from "components/workitem/IssueActivity";
import { InlineText } from "components/workitem/InlineField";
import StepsChecklist, { splitSteps } from "components/testing/StepsChecklist";
import TestCaseFields from "components/testing/TestCaseFields";
import { DEFECT_STATUS, TEST_RESULT } from "lib/labels";

export default function TestCaseView({
	testCase,
	projects,
	members,
	tasks,
	defects,
	comments,
	author,
	onChange,
	onComment,
	onFileDefect,
}) {
	const project = projects.find((p) => p.id === testCase.project_id);
	const total = splitSteps(testCase.steps).length;
	const done = (testCase.steps_done || []).filter((index) => index < total);
	const toggleStep = (index) =>
		onChange({
			steps_done: done.includes(index)
				? done.filter((i) => i !== index)
				: [...done, index].sort((a, b) => a - b),
		});

	return (
		<div className="space-y-5">
			<nav
				aria-label="Хлебные крошки"
				className="flex flex-wrap items-center gap-1.5 text-[14px] text-[var(--ds-text-subtle)]"
			>
				<Link to="/testing" className="jira-link">
					Тестирование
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
					<span className="grid h-4 w-4 place-items-center rounded-[3px] bg-[#6a9a23] text-white">
						<FlaskConical className="h-2.5 w-2.5" />
					</span>
					<span className="num">{testCase.code}</span>
				</span>
			</nav>

			<div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
				<div className="min-w-0 space-y-7">
					<div>
						<h1 className="sr-only">{testCase.title}</h1>
						<InlineText
							label="Название"
							value={testCase.title}
							onSave={(title) =>
								title.trim() &&
								onChange({ title: title.trim() })
							}
							className="!text-[24px] !font-semibold !leading-[28px]"
						/>
						<div className="mt-2 flex flex-wrap items-center gap-2">
							<StatusChip
								map={TEST_RESULT}
								value={testCase.last_result || "not_run"}
							/>
							<span className="num text-[13px] text-[var(--ds-text-subtle)]">
								ID: {testCase.code}
							</span>
						</div>
					</div>

					<DetailSection
						title="Описание"
						hint="Что проверяет кейс и зачем."
						value={testCase.description}
						placeholder="Например: проверка перевода по номеру телефона для авторизованного клиента."
						onSave={(description) => onChange({ description })}
					/>
					<DetailSection
						title="Предусловия"
						hint="Что должно быть готово до начала."
						value={testCase.preconditions}
						placeholder="Пользователь авторизован, на счёте ≥ 1000 ₽, stage доступен."
						onSave={(preconditions) => onChange({ preconditions })}
					/>

					<section>
						<div className="flex items-center justify-between gap-3">
							<h2 className="text-[16px] font-semibold">Шаги</h2>
							<span className="num text-[13px] text-[var(--ds-text-subtle)]">
								{done.length} из {total} выполнено
							</span>
						</div>
						<StepsChecklist
							steps={testCase.steps}
							done={done}
							onToggle={toggleStep}
						/>
						<details className="mt-2">
							<summary className="cursor-pointer text-[14px] text-[var(--ds-link)]">
								Редактировать шаги
							</summary>
							<div className="mt-2">
								<InlineText
									label="Шаги"
									multiline
									value={testCase.steps || ""}
									placeholder="Каждый шаг с новой строки"
									onSave={(steps) =>
										onChange({ steps, steps_done: [] })
									}
								/>
							</div>
						</details>
					</section>

					<DetailSection
						title="Тестовые данные"
						hint="Логины, номера карт, суммы, файлы."
						value={testCase.test_data}
						placeholder={
							"Логин: qa.user@company.dev\nКарта: 4242 4242 4242 4242, 12/29, CVC 123\nСумма: 1 500 ₽"
						}
						onSave={(test_data) => onChange({ test_data })}
						mono
					/>

					<div className="grid gap-6 md:grid-cols-2">
						<DetailSection
							title="Ожидаемый результат (ОР)"
							value={testCase.expected}
							placeholder="Что должно произойти."
							onSave={(expected) => onChange({ expected })}
						/>
						<DetailSection
							title="Фактический результат (ФР)"
							hint="Заполняется после прогона."
							value={testCase.actual}
							placeholder="Что произошло на самом деле."
							onSave={(actual) => onChange({ actual })}
						/>
					</div>

					<section>
						<h2 className="text-[16px] font-semibold">
							Результат прогона
						</h2>
						<div className="mt-2 flex flex-wrap gap-2">
							<button
								type="button"
								onClick={() =>
									onChange({ last_result: "passed" })
								}
								aria-pressed={testCase.last_result === "passed"}
								className="ds-btn ds-btn-default"
							>
								Пройден
							</button>
							<button
								type="button"
								onClick={() =>
									onChange({ last_result: "blocked" })
								}
								aria-pressed={
									testCase.last_result === "blocked"
								}
								className="ds-btn ds-btn-default"
							>
								Заблокирован
							</button>
							<button
								type="button"
								onClick={onFileDefect}
								className="ds-btn ds-btn-danger"
							>
								<Bug /> Провален - создать баг-репорт
							</button>
						</div>
					</section>

					<section>
						<h2 className="text-[16px] font-semibold">
							Связанные баг-репорты
						</h2>
						{defects.length === 0 ? (
							<p className="mt-2 text-[14px] text-[var(--ds-text-subtle)]">
								Баг-репортов по этому кейсу нет.
							</p>
						) : (
							<ul className="jira-rows mt-2 divide-y overflow-hidden">
								{defects.map((defect) => (
									<li key={defect.id}>
										<Link
											to="/defects/$defectId"
											params={{ defectId: defect.id }}
											className="flex items-center gap-3 px-3 py-2 text-[14px]"
										>
											<Bug className="h-4 w-4 text-[#c9372c]" />
											<span className="flex-1 truncate">
												{defect.title}
											</span>
											<StatusChip
												map={DEFECT_STATUS}
												value={defect.status}
											/>
										</Link>
									</li>
								))}
							</ul>
						)}
					</section>

					<IssueActivity
						comments={comments}
						currentUser={author}
						onComment={onComment}
					/>
				</div>

				<TestCaseFields
					testCase={testCase}
					projects={projects}
					members={members}
					tasks={tasks}
					onChange={onChange}
				/>
			</div>
		</div>
	);
}