import { useMemo, useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { FolderKanban, Plus } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import ProjectCard from "components/projects/ProjectCard";
import { useCollection } from "hooks/useCollection";
import { useRoleStream } from "hooks/useRoleStream";
import StreamToggle from "components/tasks/StreamToggle";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";

export const Route = createFileRoute("/_authed/projects/")({
	head: () => ({ meta: [{ title: "Проекты - GoDevFlow" }] }),
	component: ProjectsPage,
});

function ProjectsPage() {
	const navigate = useNavigate();
	const { user } = useAuth();
	const canCreate = hasPermission(user, "manage_projects");
	const [sort, setSort] = useState("progress_desc");
	const { items: allProjects, loading } = useCollection("Project", {
		sort: "-created_date",
	});
	const { items: tasks } = useCollection("Task", { sort: "-created_date" });
	const roleStream = useRoleStream();
	const projects = useMemo(() => {
		if (!roleStream.stream) return allProjects;
		const ids = new Set(
			tasks
				.filter((task) => task.stream === roleStream.stream)
				.map((task) => task.project_id),
		);
		return allProjects.filter((project) => ids.has(project.id));
	}, [allProjects, tasks, roleStream.stream]);

	const sorted = useMemo(() => {
		const list = [...projects];
		if (sort === "progress_asc")
			return list.sort((a, b) => (a.progress ?? 0) - (b.progress ?? 0));
		if (sort === "recent")
			return list.sort(
				(a, b) =>
					new Date(b.created_date || 0) -
					new Date(a.created_date || 0),
			);
		return list.sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0));
	}, [projects, sort]);

	const active = projects.filter(
		(project) => project.status === "active",
	).length;
	const risk = projects.filter(
		(project) => project.status === "at_risk",
	).length;

	return (
		<div className="space-y-5">
			<PageHeader
				eyebrow="Портфель"
				title="Проекты"
				description="Все продукты компании, их готовность и путь до Production."
			>
				{canCreate && (
					<ActionButton
						onClick={() => navigate({ to: "/projects/new" })}
					>
						<Plus className="h-3.5 w-3.5" />
						Новый проект
					</ActionButton>
				)}
			</PageHeader>

			<div className="flex flex-wrap items-center gap-2">
				<StreamToggle
					own={roleStream.own}
					stream={roleStream.stream}
					onChange={roleStream.setStream}
				/>
				<span className="chip-idle">Всего: {projects.length}</span>
				<span className="chip-ok">В работе: {active}</span>
				{risk > 0 && (
					<span className="chip-warn">Под риском: {risk}</span>
				)}
				<select
					value={sort}
					onChange={(event) => setSort(event.target.value)}
					aria-label="Сортировка проектов"
					className="ml-auto h-9 rounded-lg border border-input bg-card px-2.5 text-[12px] outline-none focus:border-foreground/30"
				>
					<option value="progress_desc">Сначала готовые</option>
					<option value="progress_asc">Сначала в начале пути</option>
					<option value="recent">Сначала новые</option>
				</select>
			</div>

			{loading ? (
				<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
					{[0, 1, 2].map((key) => (
						<div
							key={key}
							className="h-44 animate-pulse rounded-2xl bg-muted/60"
						/>
					))}
				</div>
			) : projects.length === 0 ? (
				<EmptyState
					icon={FolderKanban}
					title="Пока нет проектов"
					hint="Создайте первый проект, чтобы вести документацию, задачи и релизы."
				/>
			) : (
				<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
					{sorted.map((project) => (
						<ProjectCard key={project.id} project={project} />
					))}
				</div>
			)}
		</div>
	);
}