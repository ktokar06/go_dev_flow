import { Link } from "lib/navigation";
import { AlertTriangle } from "components/ui/icons";
import { cn } from "lib/utils";
import { initials, formatNumber } from "lib/format";

const STATES = {
	focus: { label: "В работе", chip: "chip-ok" },
	overloaded: { label: "Перегрузка", chip: "chip-risk" },
	meeting: { label: "На встречах", chip: "chip-info" },
	away: { label: "Нет на связи", chip: "chip-idle" },
};

export default function TeamPulse({ team }) {
	if (!team.length)
		return (
			<p className="py-2 text-[13px] text-muted-foreground">
				В команде пока никого нет.
			</p>
		);
	return (
		<div className="divide-y divide-border/60">
			{team.map((member) => {
				const state = STATES[member.state] || STATES.away;
				const critical = member.load > 100;
				return (
					<Link
						key={member.id}
						to="/team/$memberId"
						params={{ memberId: member.id }}
						className="flex min-h-12 items-center gap-3 py-2.5 first:pt-0 last:pb-0"
					>
						<div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-semibold text-foreground/70">
							{initials(member.name)}
						</div>

						<div className="min-w-0 flex-1">
							<div className="flex items-baseline gap-2">
								<p
									title={member.name}
									dir="auto"
									className="truncate text-[14px] font-medium"
								>
									{member.name || member.email || "Участник"}
								</p>
								<p className="hidden truncate text-[12px] text-muted-foreground sm:block">
									{member.role}
								</p>
							</div>
							{member.note && (
								<p className="status-warning-text mt-0.5 flex items-center gap-1 text-[12px] [overflow-wrap:anywhere]">
									<AlertTriangle className="h-3 w-3 shrink-0" />
									{member.note}
								</p>
							)}
						</div>

						<div className="hidden w-24 shrink-0 sm:block">
							<div className="h-1.5 overflow-hidden rounded-full bg-muted">
								<div
									className={cn(
										"h-full rounded-full",
										critical
											? "status-danger"
											: member.load >= 85
												? "status-warning"
												: "status-success",
									)}
									style={{
										width: `${Math.max(0, Math.min(Number(member.load) || 0, 100))}%`,
									}}
								/>
							</div>
						</div>

						<span
							className={cn(
								"num shrink-0 text-right text-[13px]",
								critical && "status-danger-text",
							)}
						>
							{formatNumber(member.load)}%
						</span>
						<span
							className={cn(
								state.chip,
								"hidden shrink-0 md:inline-flex",
							)}
						>
							{state.label}
						</span>
					</Link>
				);
			})}
		</div>
	);
}