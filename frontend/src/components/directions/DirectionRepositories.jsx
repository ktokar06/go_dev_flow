import { Link, useNavigate, useRouterState } from "lib/navigation";
import { useCollection } from "hooks/useCollection";
import { DataBoundary } from "components/common/States";
import { Field, SelectInput } from "components/common/FormFields";
import RepositoryPanel from "components/projects/RepositoryPanel";

export default function DirectionRepositories({ direction, showFiles }) {
	const projects = useCollection("Project", { sort: "name" });
	const search = useRouterState({ select: (state) => state.location.search });
	const navigate = useNavigate();
	const selected = search.project
		? projects.items.find((project) => project.id === search.project)
		: projects.items[0];
	return (
		<div className="min-w-0 space-y-4">
			<DataBoundary
				loading={projects.loading}
				error={projects.error}
				onRetry={projects.retry}
			>
				{showFiles ? (
					<>
						{!search.repository && projects.items.length > 0 && (
							<Field label="Проект">
								<SelectInput
									value={selected?.id || ""}
									onChange={(event) =>
										navigate({
											to: `/${direction}`,
											search: {
												tab: "code",
												project: event.target.value,
											},
										})
									}
									options={[
										...(!selected
											? [
													{
														value: "",
														label: "Выберите проект",
													},
												]
											: []),
										...projects.items.map((project) => ({
											value: project.id,
											label: project.name,
										})),
									]}
								/>
							</Field>
						)}
						{selected ? (
							<RepositoryPanel
								key={selected.id}
								project={selected}
								onSaved={projects.reload}
								selectedRepository={search.repository || ""}
								onSelectRepository={(repository) =>
									navigate({
										to: `/${direction}`,
										search: {
											tab: "code",
											project: selected.id,
											...(repository
												? { repository }
												: {}),
										},
									})
								}
							/>
						) : (
							<p role="status" className="panel text-sm">
								{search.project
									? "Проект недоступен или удалён. Выберите другой проект."
									: "Проектов пока нет."}
							</p>
						)}
					</>
				) : (
					<section className="panel min-w-0 space-y-4">
						<header>
							<h2 className="text-base font-semibold">Проекты</h2>
						</header>
						{projects.items.length ? (
							<ul className="divide-y rounded-md border">
								{projects.items.map((project) => (
									<li key={project.id}>
										<Link
											to="/projects/$projectId"
											params={{ projectId: project.id }}
											className="block break-words p-4 text-sm font-semibold"
										>
											{project.name}
										</Link>
									</li>
								))}
							</ul>
						) : (
							<p className="text-sm text-muted-foreground">
								Проектов пока нет.
							</p>
						)}
					</section>
				)}
			</DataBoundary>
		</div>
	);
}