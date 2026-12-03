import { useMemo } from "react";
import {
	Link,
	defineRoute as createFileRoute,
	useNavigate,
} from "lib/navigation";
import { FlaskConical, PlayCircle, Plus } from "components/ui/icons";
import { toast } from "lib/toast";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import { DataBoundary } from "components/common/States";
import ApiChecks from "components/testing/ApiChecks";
import RunCard from "components/testing/RunCard";
import { InlineSelect } from "components/workitem/InlineField";
import { Avatar } from "components/workitem/IssueBits";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { updateRecord } from "lib/records";
import { PRIORITY, STREAM, TEST_RESULT } from "lib/labels";
import { availableStreams } from "lib/roles";

const TABS = [
	{ id: "cases", label: "Тест-кейсы" },
	{ id: "api", label: "API" },
	{ id: "runs", label: "Прогоны" },
];

export const Route = createFileRoute("/_authed/testing")({
	head: () => ({ meta: [{ title: "Тестирование - GoDevFlow" }] }),
	validateSearch: (search) => ({
		tab: TABS.some((t) => t.id === search.tab) ? search.tab : undefined,
		stream: typeof search.stream === "string" ? search.stream : undefined,
	}),
	component: TestingPage,
});

function TestingPage() {
	const navigate = useNavigate();
	const { user } = useAuth();
	const search = Route.useSearch();
	const requestedTab = search.tab || "cases";
	const tab = requestedTab;
	const streams = availableStreams(user);
	const canSeeAllStreams = streams.length !== 1;
	const stream = canSeeAllStreams ? (search.stream ?? "all") : streams[0];
	const setSearch = (patch) =>
		navigate({
			to: "/testing",
			search: { ...search, ...patch },
			replace: true,
		});
	const newRun = () => navigate({ to: "/testing/runs/new" });
	const runs = useCollection("TestRun", { sort: "-started_at" });
	const cases = useCollection("TestCase", { sort: "code" });

	const visible = useMemo(
		() =>
			cases.items.filter(
				(item) =>
					stream === "all" ||
					(item.stream || (user?.role === "qa" ? "qa" : "")) ===
						stream,
			),
		[cases.items, stream, user?.role],
	);
	const failed = visible.filter(
		(item) => item.last_result === "failed",
	).length;
	const passed = visible.filter(
		(item) => item.last_result === "passed",
	).length;

	const setResult = async (testCase, last_result) => {
		const previous = cases.items;
		cases.setItems((items) =>
			items.map((item) =>
				item.id === testCase.id ? { ...item, last_result } : item,
			),
		);
		try {
			await updateRecord("TestCase", testCase.id, { last_result });
			if (last_result === "failed")
				toast.message(`${testCase.code} провален`, {
					action: {
						label: "Баг-репорт",
						onClick: () =>
							navigate({
								to: "/defects/new",
								search: { case: testCase.code },
							}),
					},
				});
		} catch (error) {
			cases.setItems(previous);
			toast.error(`Не сохранено: ${error?.message || "ошибка сервера"}`);
		}
	};

	return (
		<div className="space-y-5">
			<PageHeader
				eyebrow="Качество"
				title="Тестирование"
				description="Тест-кейсы с чек-листами шагов, API-проверки Frontend и Backend, прогоны."
			>
				<ActionButton variant="outline" onClick={newRun}>
					<PlayCircle /> Записать прогон
				</ActionButton>
				<ActionButton onClick={() => navigate({ to: "/testing/new" })}>
					<Plus /> Новый тест-кейс
				</ActionButton>
			</PageHeader>

			<nav
				role="tablist"
				aria-label="Разделы тестирования"
				className="jira-tabs flex"
			>
				{TABS.map((item) => (
					<button
						key={item.id}
						role="tab"
						type="button"
						aria-selected={tab === item.id}
						onClick={() => setSearch({ tab: item.id })}
						className={`jira-tab relative ${tab === item.id ? "is-active font-semibold" : ""}`}
					>
						{item.label}
					</button>
				))}
			</nav>

			{tab === "api" && <ApiChecks />}

			{tab === "runs" && (
				<DataBoundary
					loading={runs.loading}
					error={runs.error}
					onRetry={runs.retry}
					errorTitle="Прогоны не загрузились"
					empty={runs.items.length === 0}
					emptyState={
						<EmptyState
							icon={PlayCircle}
							title="Прогонов пока нет"
							action={
								<ActionButton onClick={newRun}>
									Записать прогон
								</ActionButton>
							}
						/>
					}
				>
					<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
						{runs.items.map((run) => (
							<RunCard key={run.id} run={run} />
						))}
					</div>
				</DataBoundary>
			)}

			{tab === "cases" && (
				<>
					<div className="flex flex-wrap items-center justify-end gap-1.5">
						<span className="chip-ok">Пройдено {passed}</span>
						<span className="chip-risk">Падают {failed}</span>
						<span className="chip-idle">
							Всего {visible.length}
						</span>
					</div>
					<DataBoundary
						loading={cases.loading}
						error={cases.error}
						onRetry={cases.retry}
						rows={5}
						errorTitle="Тест-кейсы не загрузились"
						empty={visible.length === 0}
						emptyState={
							<EmptyState
								icon={FlaskConical}
								title="Тест-кейсов нет"
								hint="Создайте первый кейс - шаги станут чек-листом."
								action={
									<ActionButton
										onClick={() =>
											navigate({ to: "/testing/new" })
										}
									>
										<Plus /> Новый тест-кейс
									</ActionButton>
								}
							/>
						}
					>
						<div className="jira-table-wrap scroll-thin">
							<div
								role="grid"
								aria-label="Тест-кейсы"
								className="jira-table"
								style={{
									"--cols":
										"minmax(300px,2fr) 130px 120px 150px 180px 170px",
								}}
							>
								<div role="row" className="jira-tr jira-thead">
									{[
										"Тест-кейс",
										"Направление",
										"Приоритет",
										"Чек-лист",
										"Исполнитель",
										"Результат",
									].map((h) => (
										<div
											key={h}
											role="columnheader"
											className="jira-th"
										>
											{h}
										</div>
									))}
								</div>
								{visible.map((item) => {
									const total = String(item.steps || "")
										.split("\n")
										.filter((s) => s.trim()).length;
									const done = (item.steps_done || []).length;
									return (
										<div
											key={item.id}
											role="row"
											className="jira-tr"
										>
											<div
												role="gridcell"
												className="jira-td jira-td-title gap-2"
											>
												<span className="grid h-4 w-4 shrink-0 place-items-center rounded-[3px] bg-[#6a9a23] text-white">
													<FlaskConical className="h-2.5 w-2.5" />
												</span>
												<Link
													to="/testing/$testCaseId"
													params={{
														testCaseId: item.id,
													}}
													className="jira-key num shrink-0 text-[13px]"
												>
													{item.code}
												</Link>
												<Link
													to="/testing/$testCaseId"
													params={{
														testCaseId: item.id,
													}}
													className="truncate text-[14px] text-[var(--ds-text)]"
												>
													{item.title}
												</Link>
											</div>
											<div
												role="gridcell"
												className="jira-td"
											>
												<span className="chip-idle">
													{STREAM[item.stream]
														?.label || "QA"}
												</span>
											</div>
											<div
												role="gridcell"
												className="jira-td"
											>
												<StatusChip
													map={PRIORITY}
													value={
														item.priority ||
														"medium"
													}
												/>
											</div>
											<div
												role="gridcell"
												className="jira-td text-[13px] text-[var(--ds-text-subtle)]"
											>
												{total
													? `${Math.min(done, total)} из ${total} шагов`
													: "Нет шагов"}
											</div>
											<div
												role="gridcell"
												className="jira-td gap-2 text-[14px]"
											>
												<Avatar
													name={item.assignee_name}
													size={22}
												/>
												<span className="truncate">
													{item.assignee_name ||
														"Не назначено"}
												</span>
											</div>
											<div
												role="gridcell"
												className="jira-td"
											>
												<InlineSelect
													label={`Результат ${item.code}`}
													value={
														item.last_result ||
														"not_run"
													}
													options={Object.entries(
														TEST_RESULT,
													).map(([value, meta]) => ({
														value,
														label: meta.label,
														node: (
															<StatusChip
																map={
																	TEST_RESULT
																}
																value={value}
															/>
														),
													}))}
													onChange={(value) =>
														setResult(item, value)
													}
													renderValue={(current) => (
														<StatusChip
															map={TEST_RESULT}
															value={
																current?.value
															}
														/>
													)}
												/>
											</div>
										</div>
									);
								})}
							</div>
						</div>
					</DataBoundary>
				</>
			)}
		</div>
	);
}