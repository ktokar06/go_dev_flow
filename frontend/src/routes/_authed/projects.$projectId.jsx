import {
	Link,
	defineRoute as createFileRoute,
	useNavigate,
} from "lib/navigation";
import { useState } from "react";
import {
	Bug,
	Download,
	ExternalLink,
	FileText,
	ListChecks,
	Rocket,
	Columns3,
	FileCode2,
	FlaskConical,
	Workflow,
	Settings,
	Plus,
} from "components/ui/icons";
import { ArrowLeft } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import StatusChip from "components/common/StatusChip";
import EmptyState from "components/common/EmptyState";
import DocumentList from "components/common/DocumentList";
import AttachmentPicker from "components/files/AttachmentPicker";
import AttachmentList from "components/files/AttachmentList";
import { useCollection } from "hooks/useCollection";
import { updateRecord } from "lib/records";
import { downloadAttachment, openAttachment } from "lib/files";
import { DEFECT_SEVERITY, RELEASE_STATUS, TASK_STATUS } from "lib/labels";
import { formatDate } from "lib/format";
import RepositoryPanel from "components/projects/RepositoryPanel";
import ProjectSettings from "components/projects/ProjectSettings";
import { TaskBoard } from "components/board/KanbanBoard";
import { BoardSearch } from "components/tasks/IssueFilters";
import ActionButton from "components/common/ActionButton";
import {
	ProjectIntegrations,
	ProjectProblems,
} from "components/projects/ProjectWorkspace";
import { useAuth } from "lib/AuthContext";
import { integrationSources, availableStreams } from "lib/roles";
import ProjectTimeReport from "components/projects/ProjectTimeReport";
import ProjectFiles from "components/projects/ProjectFiles";
import { projectRepositories } from "lib/project-repositories";
import { ErrorState } from "components/common/States";

export const Route = createFileRoute("/_authed/projects/$projectId")({
	head: () => ({ meta: [{ title: "Проект - GoDevFlow" }] }),
	component: ProjectDetailPage,
});

function Metric({ icon: Icon, label, value }) {
	return (
		<div className="panel flex items-center gap-3 p-3.5">
			<Icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.8} />
			<div>
				<p className="num text-[17px] font-semibold leading-none">
					{value}
				</p>
				<p className="mt-1 text-[10.5px] text-muted-foreground">
					{label}
				</p>
			</div>
		</div>
	);
}

function ProjectDetailPage() {
	const goCreate = useNavigate();
	const { projectId } = Route.useParams();
	const {
		items: projects,
		loading,
		error,
		retry,
		reload,
	} = useCollection("Project", { id: projectId });
	const project = projects.find((item) => item.id === projectId);
	const filter = { project_id: projectId };
	const projectMembers = useCollection("ProjectMember", {
		filter,
		filterKey: projectId,
	});
	const { items: docs } = useCollection("Document", {
		filter,
		filterKey: projectId,
	});
	const { items: tasks, setItems: setTaskItems } = useCollection("Task", {
		filter,
		filterKey: projectId,
	});
	const { items: defects } = useCollection("Defect", {
		filter,
		filterKey: projectId,
	});
	const { items: releases } = useCollection("Release", {
		filter,
		filterKey: projectId,
	});
	const { items: allFiles } = useCollection("CodeFile");
	const { items: allEvents } = useCollection("IntegrationEvent", {
		enabled: false,
	});
	const { user } = useAuth();
	const search = Route.useSearch();
	const view = [
		"overview",
		"board",
		"code",
		"reports",
		"problems",
		"integrations",
		"documents",
		"settings",
	].includes(search.tab)
		? search.tab
		: "overview";
	const setView = (tab) =>
		goCreate({
			search: (current) => ({ ...current, tab }),
			resetScroll: false,
		});
	const [boardQuery, setBoardQuery] = useState("");
	const [boardMine, setBoardMine] = useState(false);
	const [boardHigh, setBoardHigh] = useState(false);
	const [boardBlocked, setBoardBlocked] = useState(false);

	if (loading)
		return <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />;
	if (error && error.status !== 404)
		return (
			<ErrorState
				title="Проект временно недоступен"
				error={error}
				onRetry={retry}
			/>
		);

	if (!project) {
		return (
			<div className="space-y-4">
				<Link
					to="/projects"
					className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
				>
					<ArrowLeft className="h-3.5 w-3.5" /> К проектам
				</Link>
				<EmptyState
					title="Проект не найден"
					hint="Возможно, он был удалён или ссылка устарела."
				/>
			</div>
		);
	}

	const openDefects = defects.filter(
		(item) => !["resolved", "closed"].includes(item.status),
	);
	const docFiles = docs.flatMap((doc) =>
		(doc.attachments || []).map((attachment) => ({ attachment, doc })),
	);
	const projectFiles = allFiles.filter(
		(file) => file.project_id === projectId,
	);
	const events = allEvents.filter(
		(event) => event.project_name === project.name,
	);
	const streams = availableStreams(user);
	const ownStream = streams.length === 1 ? streams[0] : null;
	const tabs = [
		["Обзор", "overview", ListChecks],
		["Доска", "board", Columns3],
		["Код", "code", FileCode2],
		["Отчёты", "reports", FlaskConical],
		["Проблемы", "problems", Bug],
		...(integrationSources(user).length
			? [["Интеграции", "integrations", Workflow]]
			: []),
		["Документы", "documents", FileText],
		["Настройки", "settings", Settings],
	];
	const boardItems = tasks.filter(
		(task) =>
			`${task.issue_key || ""} ${task.title}`
				.toLowerCase()
				.includes(boardQuery.toLowerCase()) &&
			(!boardMine || task.assignee_name === user?.full_name) &&
			(!boardHigh || ["high", "critical"].includes(task.priority)) &&
			(!boardBlocked || task.blocked),
	);
	const moveTask = async (task, status) => {
		setTaskItems((items) =>
			items.map((item) =>
				item.id === task.id ? { ...item, status } : item,
			),
		);
		try {
			await updateRecord("Task", task.id, { status });
		} catch (error) {
			setTaskItems((items) =>
				items.map((item) =>
					item.id === task.id
						? { ...item, status: task.status }
						: item,
				),
			);
			throw error;
		}
	};
	const saveAttachments = async (attachments) => {
		await updateRecord("Project", project.id, { attachments });
		await reload();
	};

	return (
		<div className="min-w-0 space-y-5">
			<Link
				to="/projects"
				className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground transition hover:text-foreground"
			>
				<ArrowLeft className="h-3.5 w-3.5" /> К проектам
			</Link>

			<PageHeader
				eyebrow={project.key || "Проект"}
				title={project.name}
				description={project.description}
			>
				<div className="text-right text-[11px] text-muted-foreground">
					<p>Владелец: {project.owner_name || "-"}</p>
					<p className="num mt-0.5">
						Цель: {formatDate(project.target_date)}
					</p>
				</div>
			</PageHeader>

			<nav
				className="jira-tabs scroll-thin flex gap-1 overflow-x-auto"
				role="tablist"
				aria-label="Разделы проекта"
			>
				{tabs.map(([label, key, Icon], index) => (
					<button
						key={key}
						type="button"
						onClick={() => setView(key)}
						role="tab"
						id={`project-tab-${key}`}
						aria-controls="project-panel"
						aria-selected={view === key}
						tabIndex={view === key ? 0 : -1}
						onKeyDown={(event) => {
							const next = {
								ArrowRight: (index + 1) % tabs.length,
								ArrowLeft:
									(index + tabs.length - 1) % tabs.length,
								Home: 0,
								End: tabs.length - 1,
							}[event.key];
							if (next === undefined) return;
							event.preventDefault();
							setView(tabs[next][1]);
							document
								.getElementById(`project-tab-${tabs[next][1]}`)
								?.focus();
						}}
						className={`jira-tab relative flex shrink-0 items-center gap-1.5 px-2 pb-2.5 pt-1 text-[14px] ${view === key ? "is-active font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
					>
						<Icon
							aria-hidden="true"
							className="h-4 w-4"
							strokeWidth={1.9}
						/>
						{label}
					</button>
				))}
			</nav>

			<div
				id="project-panel"
				role="tabpanel"
				aria-labelledby={`project-tab-${view}`}
				className="space-y-4"
			>
				{view === "overview" && (
					<>
						<div className="panel flex flex-wrap items-center gap-4 p-4">
							<div className="min-w-[180px] flex-1">
								<div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
									<span>Готовность проекта</span>
									<span className="num">
										{project.progress ?? 0}%
									</span>
								</div>
								<div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
									<div
										className="status-info h-full rounded-full"
										style={{
											width: `${Math.min(project.progress ?? 0, 100)}%`,
										}}
									/>
								</div>
							</div>
							<div className="flex items-center gap-2 text-[11px] text-muted-foreground">
								<span className="chip-info">
									{project.methodology === "scrum"
										? "Scrum · backlog + спринты"
										: project.methodology === "kanban"
											? "Kanban · непрерывный поток"
											: project.methodology ===
												  "waterfall"
												? "WaterFall · последовательные этапы"
												: project.methodology ||
													"Методология не задана"}
								</span>
								<span>
									Репозиториев:{" "}
									{projectRepositories(project.repo).length}
								</span>
							</div>
						</div>

						<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
							<Metric
								icon={FileText}
								label="документов"
								value={docs.length}
							/>
							<Metric
								icon={ListChecks}
								label="задач"
								value={tasks.length}
							/>
							<Metric
								icon={Bug}
								label="открытых дефектов"
								value={openDefects.length}
							/>
							<Metric
								icon={Rocket}
								label="релизов"
								value={releases.length}
							/>
						</div>
					</>
				)}

				{view === "board" && (
					<section className="space-y-4" aria-label="Доска проекта">
						<div className="flex flex-wrap items-center gap-2">
							<BoardSearch
								value={boardQuery}
								onChange={setBoardQuery}
							/>
							{[
								["Только мои", boardMine, setBoardMine],
								["Высокий приоритет", boardHigh, setBoardHigh],
								["Блокеры", boardBlocked, setBoardBlocked],
							].map(([label, active, setActive]) => (
								<button
									key={label}
									type="button"
									className="ds-btn ds-btn-subtle"
									aria-pressed={active}
									onClick={() => setActive(!active)}
								>
									{label}
								</button>
							))}
							<ActionButton
								className="ml-auto"
								onClick={() =>
									goCreate({
										to: "/tasks/new",
										search: { project_id: project.id },
									})
								}
							>
								<Plus />
								Создать задачу
							</ActionButton>
						</div>
						<TaskBoard items={boardItems} onMove={moveTask} />
						{tasks.some((task) => task.status === "backlog") && (
							<p className="text-sm text-muted-foreground">
								Задач в бэклоге:{" "}
								{
									tasks.filter(
										(task) => task.status === "backlog",
									).length
								}
								.{" "}
								<Link
									to="/tasks/backlog"
									className="overview-link"
								>
									Открыть бэклог
								</Link>
							</p>
						)}
					</section>
				)}

				{view === "code" && (
					<div className="space-y-4">
						<RepositoryPanel project={project} onSaved={reload} />
						<ProjectFiles projectId={projectId} />
					</div>
				)}
				{view === "reports" && (
					<ProjectTimeReport projectId={projectId} />
				)}
				{view === "problems" && (
					<ProjectProblems
						defects={defects}
						events={events}
						tasks={tasks}
						stream={ownStream}
					/>
				)}
				{view === "integrations" && (
					<ProjectIntegrations
						projectId={project.id}
						projectName={project.name}
						events={events}
						sources={integrationSources(user)}
					/>
				)}

				{["overview", "documents"].includes(view) && (
					<div
						className={
							view === "overview"
								? "grid gap-4 lg:grid-cols-3"
								: "space-y-4"
						}
					>
						<section className="space-y-4" id="project-documents">
							<h3 className="text-[13px] font-semibold">
								Документация
							</h3>
							<DocumentList
								documents={docs.map((doc) => ({
									...doc,
									project_name: project.name,
								}))}
							/>
						</section>

						{view === "overview" && (
							<section className="panel p-4">
								<h3 className="text-[13px] font-semibold">
									Задачи по статусам
								</h3>
								<div className="mt-3 space-y-1.5">
									{Object.keys(TASK_STATUS).map((key) => {
										const count = tasks.filter(
											(task) => task.status === key,
										).length;
										return (
											<div
												key={key}
												className="flex items-center justify-between text-[11.5px]"
											>
												<StatusChip
													map={TASK_STATUS}
													value={key}
													className="px-1.5 py-0.5 text-[9.5px]"
												/>
												<span className="num text-muted-foreground">
													{count}
												</span>
											</div>
										);
									})}
								</div>
							</section>
						)}

						{view === "overview" && (
							<section className="panel p-4">
								<h3 className="text-[13px] font-semibold">
									Релизы
								</h3>
								<div className="mt-3 space-y-2">
									{releases.length === 0 && (
										<p className="text-[11.5px] text-muted-foreground">
											Релизов пока нет.
										</p>
									)}
									{releases.map((release) => (
										<div
											key={release.id}
											className="flex items-center justify-between gap-2"
										>
											<div className="min-w-0">
												<p className="num text-[11.5px] font-medium">
													{release.version}
												</p>
												<p className="truncate text-[10.5px] text-muted-foreground">
													{release.name}
												</p>
											</div>
											<StatusChip
												map={RELEASE_STATUS}
												value={release.status}
												className="shrink-0 px-1.5 py-0.5 text-[9.5px]"
											/>
										</div>
									))}
								</div>
							</section>
						)}
					</div>
				)}

				{["overview", "documents"].includes(view) && (
					<section className="panel p-4">
						<div className="flex flex-wrap items-start justify-between gap-3">
							<div>
								<h3 className="text-[13px] font-semibold">
									Файлы проекта
								</h3>
								<p className="mt-0.5 text-[11px] text-muted-foreground">
									Документы, макеты и архивы проекта - открыть
									или скачать.
								</p>
							</div>
							<AttachmentPicker
								attachments={project.attachments || []}
								onChange={saveAttachments}
							/>
						</div>
						<div className="mt-3">
							<AttachmentList
								attachments={project.attachments || []}
								onRemove={(attachment) =>
									saveAttachments(
										(project.attachments || []).filter(
											(item) =>
												item.file_uri !==
												attachment.file_uri,
										),
									)
								}
								empty="Файлов пока нет - прикрепите файлы или целую папку."
							/>
						</div>

						{docFiles.length > 0 && (
							<div className="mt-4 border-t border-border/70 pt-3">
								<p className="eyebrow">Файлы документации</p>
								<ul className="mt-2 divide-y divide-border/60">
									{docFiles.map(({ attachment, doc }) => (
										<li
											key={`${doc.id}-${attachment.file_uri}`}
											className="flex items-center justify-between gap-2 py-1.5"
										>
											<div className="min-w-0">
												<p className="truncate text-[11.5px] font-medium">
													{attachment.name}
												</p>
												<Link
													to="/docs/$docId"
													params={{ docId: doc.id }}
													className="block truncate text-[10px] text-muted-foreground transition hover:text-foreground"
												>
													{doc.title}
												</Link>
											</div>
											<div className="flex shrink-0 items-center gap-1">
												<button
													type="button"
													onClick={() =>
														openAttachment(
															attachment,
														)
													}
													title="Открыть"
													aria-label={`Открыть ${attachment.name}`}
													className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground transition hover:text-foreground"
												>
													<ExternalLink className="h-3.5 w-3.5" />
												</button>
												<button
													type="button"
													onClick={() =>
														downloadAttachment(
															attachment,
														)
													}
													title="Скачать"
													aria-label={`Скачать ${attachment.name}`}
													className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground transition hover:text-foreground"
												>
													<Download className="h-3.5 w-3.5" />
												</button>
											</div>
										</li>
									))}
								</ul>
							</div>
						)}
					</section>
				)}

				{view === "settings" && (
					<ProjectSettings
						project={project}
						projectMembers={projectMembers.items}
						onSaved={async () => {
							await reload();
							await projectMembers.reload();
						}}
					/>
				)}

				{view === "overview" && (
					<section className="panel p-4">
						<h3 className="text-[13px] font-semibold">
							Открытые дефекты
						</h3>
						<div className="mt-3 divide-y divide-border/60">
							{openDefects.length === 0 && (
								<p className="py-2 text-[11.5px] text-muted-foreground">
									Открытых дефектов нет.
								</p>
							)}
							{openDefects.map((defect) => (
								<div
									key={defect.id}
									className="flex items-center justify-between gap-3 py-2"
								>
									<p className="min-w-0 truncate text-[11.5px]">
										{defect.title}
									</p>
									<div className="flex shrink-0 items-center gap-2">
										<StatusChip
											map={DEFECT_SEVERITY}
											value={defect.severity}
											className="px-1.5 py-0.5 text-[9.5px]"
										/>
										<span className="hidden text-[10.5px] text-muted-foreground sm:inline">
											{defect.assignee_name}
										</span>
									</div>
								</div>
							))}
						</div>
					</section>
				)}
			</div>
		</div>
	);
}