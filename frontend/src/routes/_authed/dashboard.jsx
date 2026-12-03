import { useState } from "react";
import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { format } from "lib/dates";
import { useToday } from "hooks/useToday";
import KpiCard from "components/overview/KpiCard";
import KpiDetailDialog from "components/overview/KpiDetailDialog";
import TeamPulse from "components/overview/TeamPulse";
import ActivityFeed from "components/overview/ActivityFeed";
import MeetingsPanel from "components/overview/MeetingsPanel";
import { useOverviewData } from "components/overview/useOverviewData";
import Section from "components/common/Section";
import { IssueTypeIcon } from "components/workitem/IssueBits";
import { DataBoundary, ErrorState, Skeleton } from "components/common/States";
import { useCollection } from "hooks/useCollection";

export const Route = createFileRoute("/_authed/dashboard")({
	head: () => ({ meta: [{ title: "Обзор - GoDevFlow" }] }),
	component: OverviewPage,
});

function OverviewPage() {
	const today = useToday();
	const [metric, setMetric] = useState(null);
	const data = useOverviewData();
	const projects = useCollection("Project", { sort: "-created_date" });
	const { collections: c, release } = data;
	const retryKpis = () =>
		[c.releases, c.tasks, c.defects, c.members].forEach(
			(item) => item.error && item.retry(),
		);
	return (
		<div className="overview-minimal space-y-10">
			<header className="flex flex-wrap items-center gap-4">
				<div>
					<h1>Обзор</h1>
					<p className="mt-1 text-sm text-muted-foreground">
						{today ? format(today, "d MMMM") : ""}
					</p>
				</div>
			</header>
			<section
				className="space-y-3"
				aria-label="Проекты рабочего пространства"
			>
				<div className="flex items-center justify-between gap-3">
					<h2>Проекты</h2>
					<Link to="/projects" className="overview-link text-sm">
						Все проекты
					</Link>
				</div>
				<DataBoundary
					loading={projects.loading}
					error={projects.error}
					onRetry={projects.retry}
				>
					<ul className="divide-y">
						{projects.items.slice(0, 5).map((project) => (
							<li key={project.id} className="py-3">
								<Link
									to="/projects/$projectId"
									params={{ projectId: project.id }}
									className="block font-medium"
								>
									{project.name}
								</Link>
								<span className="text-sm text-muted-foreground">
									{project.key} · {project.methodology}
								</span>
							</li>
						))}
					</ul>
					{!projects.items.length && (
						<p className="text-sm text-muted-foreground">
							В этом рабочем пространстве пока нет проектов.
						</p>
					)}
				</DataBoundary>
			</section>
			<section aria-label="Ключевые показатели">
				{data.kpiError && !data.kpiLoading ? (
					<ErrorState
						title="Часть показателей не загрузилась"
						error={data.kpiError}
						onRetry={retryKpis}
					/>
				) : (
					<div className="gdf-frame gdf-frame-flush gdf-frame-grid grid sm:grid-cols-2 xl:grid-cols-4">
						{data.kpiLoading
							? [0, 1, 2, 3].map((i) => (
									<div key={i} className="space-y-3 p-5">
										<Skeleton className="h-3 w-28" />
										<Skeleton className="h-9 w-20" />
									</div>
								))
							: data.kpis.map(({ id, ...kpi }) => (
									<KpiCard
										key={id}
										{...kpi}
										onClick={() => setMetric(id)}
									/>
								))}
					</div>
				)}
			</section>
			<section className="space-y-3" aria-label="Задачи в работе">
				<div className="flex items-center justify-between gap-3">
					<h2>В работе</h2>
					<Link to="/tasks" className="overview-link text-sm">
						Все задачи
					</Link>
				</div>
				<DataBoundary
					loading={c.tasks.loading}
					error={c.tasks.error}
					onRetry={c.tasks.retry}
				>
					{data.inFlightTasks.length ? (
						<ul className="space-y-1">
							{data.inFlightTasks.slice(0, 5).map((task) => (
								<li key={task.id}>
									<Link
										to="/tasks/$taskId"
										params={{ taskId: task.id }}
										className="overview-task flex min-h-12 flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
									>
										<span
											title={task.title}
											className="flex min-w-0 flex-1 items-center gap-2 [overflow-wrap:anywhere]"
										>
											<IssueTypeIcon type={task.type} />
											<span className="min-w-0">
												{task.title}
											</span>
										</span>
										<span
											title={task.assignee_name}
											className="min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere] sm:max-w-[40%]"
										>
											{task.assignee_name ||
												"Не назначена"}
										</span>
									</Link>
								</li>
							))}
						</ul>
					) : (
						<div className="app-empty-work py-5">
							<p className="text-sm font-medium">
								Нет задач в работе
							</p>
							<p className="mt-1 max-w-prose text-sm text-muted-foreground">
								Откройте список, чтобы выбрать следующую задачу
								и посмотреть её подробности.
							</p>
							<Link
								to="/tasks/list"
								className="ds-btn ds-btn-default mt-4"
							>
								Открыть задачи
							</Link>
						</div>
					)}
				</DataBoundary>
			</section>
			<div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
				<details className="overview-details self-start">
					<summary>Команда и события</summary>
					<div className="mt-4 space-y-6">
						<Section
							title="Команда"
							action={
								<Link
									to="/team"
									className="overview-link text-sm"
								>
									Все участники
								</Link>
							}
						>
							<DataBoundary
								loading={c.members.loading}
								error={c.members.error}
								onRetry={c.members.retry}
							>
								<TeamPulse team={data.team.slice(0, 5)} />
							</DataBoundary>
						</Section>
						<Section title="События">
							<DataBoundary
								loading={c.events.loading}
								error={c.events.error}
								onRetry={c.events.retry}
							>
								<ActivityFeed events={data.feed} />
							</DataBoundary>
						</Section>
					</div>
				</details>
				<aside aria-label="Календарь">
					<MeetingsPanel
						meetings={c.meetings.items}
						loading={c.meetings.loading}
						error={c.meetings.error}
						onRetry={c.meetings.retry}
						today={today}
					/>
				</aside>
			</div>
			<KpiDetailDialog
				metric={metric}
				onOpenChange={(open) => !open && setMetric(null)}
				release={release}
				checks={data.checks}
				tasks={data.inFlightTasks}
				defects={data.openDefects}
				members={data.team}
			/>
		</div>
	);
}