import { Link } from "lib/navigation";
import { ExternalLink as ArrowUpRight } from "components/ui/icons";
import StatusChip from "components/common/StatusChip";
import { METHODOLOGY, PROJECT_STATUS } from "lib/labels";
import { formatDate } from "lib/format";

export default function ProjectCard({ project }) {
	return (
		<Link
			to="/projects/$projectId"
			params={{ projectId: project.id }}
			className="panel flex min-w-0 flex-col p-4"
		>
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<div className="flex flex-wrap items-center gap-2">
						<span className="num text-xs text-muted-foreground">
							{project.key || "PRJ"}
						</span>
						<StatusChip
							map={PROJECT_STATUS}
							value={project.status}
						/>
						{project.methodology && (
							<span className="chip-idle">
								{METHODOLOGY[project.methodology]?.label ||
									project.methodology}
							</span>
						)}
					</div>
					<h3 className="mt-2.5 line-clamp-2 text-[13px] font-semibold [overflow-wrap:anywhere]">
						{project.name}
					</h3>
				</div>
				<ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
			</div>

			<p className="mt-2.5 line-clamp-2 min-h-[30px] text-[11.5px] leading-snug text-muted-foreground">
				{project.description || "Описание не заполнено"}
			</p>

			<div className="mt-auto pt-3">
				<div className="flex items-center justify-between text-[10px] text-muted-foreground">
					<span>Готовность</span>
					<span className="num text-foreground/80">
						{project.progress ?? 0}%
					</span>
				</div>
				<div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
					<div
						className="status-info h-full rounded-full"
						style={{
							width: `${Math.min(project.progress ?? 0, 100)}%`,
						}}
					/>
				</div>
				<div className="mt-3 flex items-center justify-between gap-3 text-[10.5px] text-muted-foreground">
					<span className="truncate">
						{project.owner_name || "Владелец не назначен"}
					</span>
					<span className="num shrink-0">
						до {formatDate(project.target_date, "d MMM")}
					</span>
				</div>
			</div>
		</Link>
	);
}