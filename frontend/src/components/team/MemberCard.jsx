import { Link } from "lib/navigation";
import StatusChip from "components/common/StatusChip";
import ActionButton from "components/common/ActionButton";
import MemberAvatar from "components/team/MemberAvatar";
import { MEMBER_STATE } from "lib/labels";
import { AlertTriangle, ChevronRight } from "components/ui/icons";
import { cn } from "lib/utils";

export default function MemberCard({ member, onEdit }) {
	const critical = (member.load ?? 0) > 100;
	const loadTone = critical
		? "status-danger"
		: (member.load ?? 0) >= 85
			? "status-warning"
			: "status-success";

	return (
		<div className="panel flex flex-col p-4">
			<div className="flex items-start justify-between gap-2">
				<Link
					to="/team/$memberId"
					params={{ memberId: member.id }}
					className="flex min-w-0 items-center gap-2.5 transition hover:text-accent"
				>
					<MemberAvatar member={member} size="md" />
					<div className="min-w-0">
						<p className="truncate text-[13px] font-semibold">
							{member.name}
						</p>
						<p className="truncate text-[10.5px] text-muted-foreground">
							{member.role}{" "}
							{member.seniority ? `· ${member.seniority}` : ""}
						</p>
					</div>
				</Link>
				<StatusChip map={MEMBER_STATE} value={member.state} />
			</div>

			<p className="mt-2.5 line-clamp-2 min-h-[30px] text-[11.5px] leading-snug text-muted-foreground">
				{member.current_task || "Текущая задача не указана"}
			</p>

			<div className="mt-3 space-y-2">
				<div>
					<div className="flex items-center justify-between text-[10px] text-muted-foreground">
						<span>Загруженность</span>
						<span
							className={cn(
								"num",
								critical && "status-danger-text",
							)}
						>
							{member.load ?? 0}%
						</span>
					</div>
					<div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
						<div
							className={cn("h-full rounded-full", loadTone)}
							style={{
								width: `${Math.min(member.load ?? 0, 100)}%`,
							}}
						/>
					</div>
				</div>
				<div>
					<div className="flex items-center justify-between text-[10px] text-muted-foreground">
						<span>Прогресс задач</span>
						<span className="num">{member.progress ?? 0}%</span>
					</div>
					<div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
						<div
							className="status-success h-full rounded-full"
							style={{
								width: `${Math.min(member.progress ?? 0, 100)}%`,
							}}
						/>
					</div>
				</div>
			</div>

			{member.note && (
				<p className="status-warning-text mt-2.5 flex items-start gap-1.5 rounded-lg bg-[hsl(39_48%_72%_/_0.15)] px-2 py-1.5 text-[10.5px] leading-snug">
					<AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
					{member.note}
				</p>
			)}

			<div className="mt-auto flex items-center justify-between gap-2 pt-3">
				<Link
					to="/team/$memberId"
					params={{ memberId: member.id }}
					className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-muted-foreground transition hover:text-foreground"
				>
					Профиль
					<ChevronRight className="h-3 w-3" />
				</Link>
				{onEdit && (
					<ActionButton
						variant="ghost"
						size="sm"
						onClick={() => onEdit(member)}
					>
						Обновить статус
					</ActionButton>
				)}
			</div>
		</div>
	);
}