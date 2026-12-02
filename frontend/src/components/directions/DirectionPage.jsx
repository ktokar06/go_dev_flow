import { Link, useNavigate, useRouterState } from "lib/navigation";
import { Bug, FlaskConical, ListChecks, Plus, Server, Users } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import StatusChip from "components/common/StatusChip";
import { DataBoundary } from "components/common/States";
import CodeFileList from "components/directions/CodeFileList";
import ServiceCatalog from "components/directions/ServiceCatalog";
import VirtualMachines from "components/directions/VirtualMachines";
import DirectionRepositories from "components/directions/DirectionRepositories";
import { StatusLozenge, Avatar } from "components/workitem/IssueBits";
import { useCollection } from "hooks/useCollection";
import { DEFECT_SEVERITY, TEST_RESULT } from "lib/labels";
import { formatDate } from "lib/format";
import { useAuth } from "lib/AuthContext";
import { useMe } from "hooks/useMe";

const CONFIG = {
	frontend: {
		title: "Frontend",
		stream: "frontend",
		description: "Экраны продукта, доступность, производительность и клиентский код.",
		catalogs: [["screen", "Экраны"]],
	},
	backend: {
		title: "Backend",
		stream: "backend",
		description: "Сервисы, API, интеграции и серверный код.",
		catalogs: [["service", "Сервисы и API"]],
	},
	devops: {
		title: "DevOps",
		stream: "devops",
		description: "Окружения, пайплайны, мониторинг и выкат.",
		catalogs: [
			["environment", "Окружения"],
			["pipeline", "Пайплайны"],
			["vms", "VM"],
		],
	},
};

export default function DirectionPage({ direction }) {
	const { user } = useAuth();
	return user?.role === "team_lead" ? (
		<LeadDirection key={direction} direction={direction} />
	) : (
		<GeneralDirection direction={direction} />
	);
}

function LeadDirection({ direction }) {
	const data = useMe(`direction/${direction}`);
	return (
		<DataBoundary
			loading={data.loading}
			error={data.error}
			onRetry={data.retry}
			errorTitle="Обзор команды не загрузился"
		>
			<DirectionView direction={direction} data={data.meta} team={data.meta.team} />
		</DataBoundary>
	);
}

function GeneralDirection({ direction }) {
	const tasks = useCollection("Task");
	const services = useCollection("Service", { sort: "name" });
	const { items: defects } = useCollection("Defect");
	const { items: cases } = useCollection("TestCase", { sort: "code" });
	const { items: files } = useCollection("CodeFile");
	const { items: members } = useCollection("TeamMember");

	return (
		<DataBoundary
			loading={tasks.loading || services.loading}
			error={tasks.error || services.error}
			onRetry={() => {
				tasks.retry();
				services.retry();
			}}
		>
			<DirectionView
				direction={direction}
				data={{
					tasks: tasks.items,
					services: services.items,
					defects,
					cases,
					files,
					members,
				}}
			/>
		</DataBoundary>
	);
}

function DirectionView({ direction, data, team }) {
	const navigate = useNavigate();
	const config = CONFIG[direction];
	const search = useRouterState({ select: (state) => state.location.search });
	const tab = search.tab || "overview";
	const setTab = (next) =>
		navigate({
			to: `/${direction}`,
			search: next === "overview" ? {} : { tab: next },
			replace: true,
		});
	const by = (list = []) => list.filter((item) => item.stream === config.stream);
	const dirTasks = by(data.tasks);
	const dirDefects = by(data.defects).filter((d) => !["resolved", "closed"].includes(d.status));
	const dirCases = by(data.cases);
	const dirFiles = by(data.files);
	const dirMembers = by(data.members);
	const dirServices = by(data.services);
	const preview = (items) => (team ? items : items.slice(0, 8));
	const problems = dirServices.filter((s) =>
		["degraded", "down", "failed"].includes(s.status),
	).length;

	const TABS = [
		["overview", "Обзор"],
		...config.catalogs.map(([kind, label]) => [kind, label]),
		["code", "Код"],
	];

	return (
		<div className="space-y-5">
			<PageHeader
				eyebrow={team ? `Моя команда · ${team}` : "Направление"}
				title={config.title}
				description={
					team
						? `Обзор ${config.title} команды ${team}: работа, качество и загрузка сотрудников.`
						: config.description
				}
			>
				<ActionButton variant="outline" onClick={() => navigate({ to: "/defects/new" })}>
					<Bug /> Баг-репорт
				</ActionButton>
				<ActionButton onClick={() => navigate({ to: "/tasks/new" })}>
					<Plus /> Задача
				</ActionButton>
			</PageHeader>

			<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
				<Metric
					icon={ListChecks}
					label="Задачи в работе"
					value={dirTasks.filter((t) => !["done", "backlog"].includes(t.status)).length}
					hint={`${dirTasks.filter((t) => t.blocked).length} заблокировано`}
				/>
				<Metric
					icon={Bug}
					label="Открытые баги"
					value={dirDefects.length}
					hint={`${dirDefects.filter((d) => ["critical", "blocker"].includes(d.severity)).length} critical/blocker`}
				/>
				<Metric
					icon={Server}
					label={config.catalogs[0][1]}
					value={dirServices.length}
					hint={
						problems
							? `${problems} с проблемами`
							: dirServices.length
								? "Нет отмеченных проблем"
								: "Нет данных"
					}
					tone={problems ? "risk" : undefined}
				/>
				<Metric
					icon={Users}
					label="Люди направления"
					value={dirMembers.length}
					hint={`${dirCases.length} тест-кейсов`}
				/>
			</div>

			<nav role="tablist" aria-label="Разделы направления" className="jira-tabs flex">
				{TABS.map(([id, label]) => (
					<button
						key={id}
						role="tab"
						type="button"
						aria-selected={tab === id}
						id={`direction-tab-${id}`}
						aria-controls="direction-panel"
						tabIndex={tab === id ? 0 : -1}
						onKeyDown={(event) => {
							const index = TABS.findIndex(([value]) => value === id);
							const next =
								event.key === "ArrowRight"
									? (index + 1) % TABS.length
									: event.key === "ArrowLeft"
										? (index + TABS.length - 1) % TABS.length
										: event.key === "Home"
											? 0
											: event.key === "End"
												? TABS.length - 1
												: null;
							if (next === null) return;
							event.preventDefault();
							setTab(TABS[next][0]);
							document.getElementById(`direction-tab-${TABS[next][0]}`)?.focus();
						}}
						onClick={() => setTab(id)}
						className={`jira-tab relative ${tab === id ? "is-active font-semibold" : ""}`}
					>
						{label}
					</button>
				))}
			</nav>

			<div
				id="direction-panel"
				role="tabpanel"
				aria-labelledby={`direction-tab-${tab}`}
				tabIndex={0}
			>
				{tab === "code" && <div className="mb-5"><DirectionRepositories key={direction} direction={direction} showFiles /></div>}
				{config.catalogs.map(
					([kind, label]) =>
						kind !== "vms" &&
						tab === kind && (
							<section key={kind} aria-label={label}>
								<ServiceCatalog
									kind={kind}
									items={dirServices.filter((s) => s.kind === kind)}
								/>
							</section>
						),
				)}

				{direction === "devops" && tab === "vms" && <VirtualMachines />}

				{tab === "code" && dirFiles.length > 0 && (
					<section className="panel !p-0 overflow-hidden">
						<h3 className="px-4 py-3 text-sm font-semibold">Файлы, сохранённые в GoDevFlow</h3>
						<CodeFileList files={dirFiles} />
					</section>
				)}

				{tab === "overview" && (
					<div className="grid gap-5 xl:grid-cols-2">
						<Block
							title={team ? "Задачи моей команды" : "Задачи направления"}
							to={team ? undefined : "/tasks/list"}
							empty="Задач нет."
						>
							{preview(dirTasks).map((task) => (
								<Row
									key={task.id}
									to="/tasks/$taskId"
									params={{ taskId: task.id }}
									title={task.title}
									code={task.issue_key}
									right={<StatusLozenge status={task.status} />}
									person={task.assignee_name}
									meta={
										task.due_date
											? `до ${formatDate(task.due_date, "d MMM")}`
											: ""
									}
								/>
							))}
						</Block>
						<Block
							title="Открытые баги"
							to={team ? undefined : "/defects"}
							empty="Открытых багов нет."
						>
							{preview(dirDefects).map((d) => (
								<Row
									key={d.id}
									to="/defects/$defectId"
									params={{ defectId: d.id }}
									title={d.title}
									code={`BUG-${d.id.slice(0, 4).toUpperCase()}`}
									right={<StatusChip map={DEFECT_SEVERITY} value={d.severity} />}
									person={d.assignee_name}
								/>
							))}
						</Block>
						<Block
							title="Тест-кейсы"
							to={team ? undefined : "/testing"}
							empty="Тест-кейсов нет."
						>
							{preview(dirCases).map((c) => (
								<Row
									key={c.id}
									to="/testing/$testCaseId"
									params={{ testCaseId: c.id }}
									title={c.title}
									code={c.code}
									icon={FlaskConical}
									right={
										<StatusChip
											map={TEST_RESULT}
											value={c.last_result || "not_run"}
										/>
									}
									person={c.assignee_name}
								/>
							))}
						</Block>
						<Block title="Люди направления" empty="Нет сотрудников.">
							{dirMembers.map((m) => (
								<Row
									key={m.id}
									to="/team/$memberId"
									params={{ memberId: m.id }}
									title={m.name}
									meta={`${m.role} · ${m.team || "—"}`}
									right={<span className="num text-[13px]">{m.load ?? 0}%</span>}
									person={m.name}
								/>
							))}
						</Block>
					</div>
				)}
			</div>
		</div>
	);
}

function Metric({ icon: Icon, label, value, hint, tone }) {
	return (
		<section className="panel">
			<div className="flex items-center justify-between">
				<span className="eyebrow">{label}</span>
				<Icon aria-hidden="true" className="h-4 w-4 text-[var(--ds-text-subtlest)]" />
			</div>
			<p className="num mt-2 text-[28px] font-semibold leading-none">{value}</p>
			{hint && (
				<p
					className={`mt-2 text-[13px] ${tone === "risk" ? "gdf-error-text" : "text-[var(--ds-text-subtle)]"}`}
				>
					{hint}
				</p>
			)}
		</section>
	);
}

function Block({ title, to, empty, children }) {
	const list = [children].flat().filter(Boolean);
	return (
		<section className="panel !p-0 overflow-hidden">
			<header className="flex items-center justify-between border-b px-4 py-3">
				<h2 className="text-[16px] font-semibold">{title}</h2>
				{to && (
					<Link to={to} className="jira-link text-[13px]">
						Все
					</Link>
				)}
			</header>
			{list.length ? (
				<ul className="max-h-96 overflow-y-auto divide-y">{list}</ul>
			) : (
				<p className="px-4 py-4 text-[14px] text-[var(--ds-text-subtle)]">{empty}</p>
			)}
		</section>
	);
}

function Row({ to, params, title, code, meta, right, person }) {
	return (
		<li>
			<Link
				to={to}
				params={params}
				className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--ds-bg-neutral)]"
			>
				<Avatar name={person} size={24} />
				<span className="min-w-0 flex-1">
					<span className="flex items-center gap-2">
						{code && (
							<span className="num shrink-0 text-[12px] text-[var(--ds-link)]">
								{code}
							</span>
						)}
						<span className="truncate text-[14px]">{title}</span>
					</span>
					{meta && (
						<span className="block truncate text-[12px] text-[var(--ds-text-subtle)]">
							{meta}
						</span>
					)}
				</span>
				{right}
			</Link>
		</li>
	);
}
