import { Link } from "lib/navigation";
import {
	AlertTriangle,
	Bug,
	FileCode2,
	FlaskConical,
	Workflow,
} from "components/ui/icons";
import StatusChip from "components/common/StatusChip";
import CodeFileList from "components/directions/CodeFileList";
import EventFeed from "components/integrations/EventFeed";
import { DEFECT_SEVERITY, DEFECT_STATUS, RUN_STATUS } from "lib/labels";
import { relativeTime } from "lib/format";
import { useState } from "react";
import { IntegrationsPage } from "routes/_authed/integrations";

const STREAM_LABEL = {
	frontend: "Frontend",
	backend: "Backend",
	devops: "DevOps",
	qa: "QA",
};

export function ProjectCode({ files, stream }) {
	const visible = stream
		? files.filter((file) => file.stream === stream)
		: files;
	const groups = Object.entries(
		visible.reduce(
			(acc, file) => ({
				...acc,
				[file.stream || "other"]: [
					...(acc[file.stream || "other"] || []),
					file,
				],
			}),
			{},
		),
	);
	if (!visible.length)
		return <Empty icon={FileCode2} text="Кодовых файлов пока нет." />;
	return (
		<div className="space-y-4">
			{groups.map(([key, items]) => (
				<section key={key} className="panel !p-0 overflow-hidden">
					<header className="flex items-center justify-between px-4 py-3">
						<h3 className="text-[13px] font-semibold">
							{STREAM_LABEL[key] || key}
						</h3>
						<span className="num text-[10px] text-muted-foreground">
							{items.length} файлов
						</span>
					</header>
					<CodeFileList files={items} />
				</section>
			))}
		</div>
	);
}

export function ProjectReports({ runs, tasks, defects, events }) {
	const done = tasks.filter((task) => task.status === "done").length;
	const spent = tasks.reduce(
		(sum, task) => sum + Number(task.spent_hours || 0),
		0,
	);
	const estimate = tasks.reduce(
		(sum, task) => sum + Number(task.estimate_hours || 0),
		0,
	);
	const failedBuilds = events.filter(
		(event) =>
			event.source?.toLowerCase() === "jenkins" &&
			event.status === "failed",
	).length;
	const totals = runs.reduce(
		(acc, run) => ({
			total: acc.total + (run.total || 0),
			passed: acc.passed + (run.passed || 0),
		}),
		{ total: 0, passed: 0 },
	);
	const passRate = totals.total
		? Math.round((totals.passed / totals.total) * 100)
		: 0;
	const stats = [
		["Задачи выполнены", `${done} / ${tasks.length}`],
		["Трудозатраты", `${spent} / ${estimate} ч`],
		["Прохождение тестов", `${passRate}%`],
		[
			"Открытые дефекты",
			defects.filter(
				(item) => !["resolved", "closed"].includes(item.status),
			).length,
		],
		["Упавшие сборки", failedBuilds],
	];
	return (
		<div className="space-y-4">
			<div className="gdf-frame gdf-frame-flush gdf-frame-grid grid sm:grid-cols-2 xl:grid-cols-5">
				{stats.map(([label, value]) => (
					<section key={label} className="p-5">
						<p className="text-sm text-muted-foreground">{label}</p>
						<p className="num mt-2 text-2xl font-semibold">
							{value}
						</p>
					</section>
				))}
			</div>
			<section className="panel !p-0 overflow-hidden">
				<header className="flex items-center gap-2 px-4 py-3">
					<FlaskConical className="h-4 w-4 text-muted-foreground" />
					<h3 className="text-base font-semibold">
						Отчёты тестовых прогонов
					</h3>
				</header>
				{runs.length ? (
					<div className="divide-y">
						{runs.map((run) => (
							<div
								key={run.id}
								className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]"
							>
								<div className="min-w-0">
									<p className="truncate text-sm font-medium">
										{run.name}
									</p>
									<p className="num mt-0.5 text-xs text-muted-foreground">
										{run.build} · {run.environment} ·{" "}
										{run.duration}
									</p>
								</div>
								<div className="hidden h-1.5 overflow-hidden rounded-full bg-secondary sm:block">
									<div
										className="h-full bg-foreground"
										style={{
											width: `${run.total ? (run.passed / run.total) * 100 : 0}%`,
										}}
									/>
								</div>
								<p className="num hidden text-[11px] text-muted-foreground sm:block">
									{run.passed}/{run.total} · упало{" "}
									{run.failed}
								</p>
								<StatusChip
									map={RUN_STATUS}
									value={run.status}
									className="px-1.5 py-0.5 text-[9.5px]"
								/>
							</div>
						))}
					</div>
				) : (
					<Empty icon={FlaskConical} text="Прогонов пока нет." bare />
				)}
			</section>
		</div>
	);
}

export function ProjectProblems({ defects, events, tasks, stream }) {
	const openDefects = defects.filter(
		(item) =>
			!["resolved", "closed"].includes(item.status) &&
			(!stream || item.stream === stream),
	);
	const incidents = events.filter(
		(event) =>
			["failed", "warning"].includes(event.status) &&
			(!stream || event.payload?.stream === stream),
	);
	const blocked = tasks.filter(
		(task) => task.blocked && (!stream || task.stream === stream),
	);
	return (
		<div className="grid gap-4 lg:grid-cols-2">
			<section className="panel overflow-hidden">
				<header className="flex items-center gap-2 px-4 py-3">
					<Bug className="h-4 w-4 text-muted-foreground" />
					<h3 className="text-[13px] font-semibold">
						Открытые дефекты
					</h3>
					<span className="num ml-auto text-[10px] text-muted-foreground">
						{openDefects.length}
					</span>
				</header>
				{openDefects.length ? (
					<div className="divide-y">
						{openDefects.map((defect) => (
							<Link
								key={defect.id}
								to="/defects/$defectId"
								params={{ defectId: defect.id }}
								className="block px-4 py-3"
							>
								<div className="flex items-center gap-2">
									<StatusChip
										map={DEFECT_SEVERITY}
										value={defect.severity}
										className="px-1.5 py-0.5 text-[9px]"
									/>
									<StatusChip
										map={DEFECT_STATUS}
										value={defect.status}
										className="px-1.5 py-0.5 text-[9px]"
									/>
									<span className="ml-auto text-[10px] text-muted-foreground">
										{STREAM_LABEL[defect.stream] || ""}
									</span>
								</div>
								<p className="mt-1.5 text-[12px] font-medium">
									{defect.title}
								</p>
								<p className="mt-0.5 text-[10.5px] text-muted-foreground">
									{defect.assignee_name || "Не назначен"} ·{" "}
									{defect.build}
								</p>
							</Link>
						))}
					</div>
				) : (
					<Empty icon={Bug} text="Открытых дефектов нет." bare />
				)}
			</section>
			<section className="panel overflow-hidden">
				<header className="flex items-center gap-2 px-4 py-3">
					<AlertTriangle className="h-4 w-4 text-muted-foreground" />
					<h3 className="text-[13px] font-semibold">
						Инциденты CI/CD и событий
					</h3>
					<span className="num ml-auto text-[10px] text-muted-foreground">
						{incidents.length}
					</span>
				</header>
				{incidents.length ? (
					<div className="divide-y">
						{incidents.map((event) => (
							<Link
								key={event.id}
								to="/integrations/$eventId"
								params={{ eventId: event.id }}
								className="block px-4 py-3"
							>
								<p className="text-[10px] uppercase tracking-wider text-muted-foreground">
									{event.source} ·{" "}
									{relativeTime(event.occurred_at)}
								</p>
								<p className="mt-1 text-[12px]">
									{event.message}
								</p>
							</Link>
						))}
					</div>
				) : (
					<Empty icon={AlertTriangle} text="Инцидентов нет." bare />
				)}
				{blocked.length > 0 && (
					<div className="px-4 py-3">
						<p className="eyebrow">Заблокированные задачи</p>
						{blocked.map((task) => (
							<Link
								key={task.id}
								to="/tasks/$taskId"
								params={{ taskId: task.id }}
								className="mt-1.5 block text-[12px] hover:underline"
							>
								{task.title}
							</Link>
						))}
					</div>
				)}
			</section>
		</div>
	);
}

export function ProjectIntegrations({
	events: allEvents,
	sources: allowed,
	projectId,
	projectName,
}) {
	const [selected, setSelected] = useState("");
	const events = allEvents.filter((event) =>
		allowed.includes(event.source?.toLowerCase()),
	);
	const sources = [
		["jenkins", "Jenkins", "CI/CD: сборки, тесты, деплой"],
		["kafka", "Kafka", "События сервисов и consumer lag"],
		["n8n", "n8n", "Автоматизации и вебхуки"],
	].filter(([key]) => allowed.includes(key));
	return (
		<>
			<div className="space-y-4">
				<div className="grid gap-3 md:grid-cols-3">
					{sources.map(([key, name, hint]) => {
						const own = events.filter(
							(event) => event.source?.toLowerCase() === key,
						);
						const last = own[0];
						return (
							<button
								type="button"
								key={key}
								onClick={() => setSelected(key)}
								aria-pressed={selected === key}
								className="panel block p-4 text-left"
							>
								<div className="flex items-center gap-2">
									<Workflow className="h-4 w-4 text-muted-foreground" />
									<p className="text-[13px] font-semibold">
										{name}
									</p>
									<span className="num ml-auto text-[10px] text-muted-foreground">
										{own.length}
									</span>
								</div>
								<p className="mt-1 text-[10.5px] text-muted-foreground">
									{hint}
								</p>
								<p className="mt-3 line-clamp-2 text-[11.5px]">
									{last?.message || "Событий нет"}
								</p>
							</button>
						);
					})}
				</div>
				{selected && allowed.includes(selected) && (
					<IntegrationsPage
						key={selected}
						initialSource={selected}
						embedded
						projectId={projectId}
						projectName={projectName}
					/>
				)}
				<section className="panel p-4">
					<h3 className="text-[13px] font-semibold">
						Поток событий проекта
					</h3>
					<div className="mt-4">
						<EventFeed events={events} />
					</div>
				</section>
			</div>
		</>
	);
}

function Empty({ icon: Icon, text, bare }) {
	return (
		<div
			className={
				bare ? "px-4 py-8 text-center" : "panel px-4 py-10 text-center"
			}
		>
			<Icon className="mx-auto h-5 w-5 text-muted-foreground" />
			<p className="mt-2 text-[11.5px] text-muted-foreground">{text}</p>
		</div>
	);
}