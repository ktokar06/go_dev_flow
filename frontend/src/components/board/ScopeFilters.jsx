export default function ScopeFilters({
	projects = [],
	members = [],
	projectId,
	onProject,
	assignee,
	onAssignee,
	children,
}) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			<select
				value={projectId}
				onChange={(event) => onProject(event.target.value)}
				aria-label="Фильтр по проекту"
				className="h-9 rounded-lg border border-input bg-card px-2.5 text-[12px] outline-none focus:border-foreground/30"
			>
				<option value="all">Все проекты</option>
				{projects.map((project) => (
					<option key={project.id} value={project.id}>
						{project.name}
					</option>
				))}
			</select>

			{onAssignee && (
				<select
					value={assignee}
					onChange={(event) => onAssignee(event.target.value)}
					aria-label="Фильтр по исполнителю"
					className="h-9 rounded-lg border border-input bg-card px-2.5 text-[12px] outline-none focus:border-foreground/30"
				>
					<option value="all">Все исполнители</option>
					{members.map((member) => (
						<option key={member.id} value={member.name}>
							{member.name}
						</option>
					))}
				</select>
			)}

			{children}
		</div>
	);
}
