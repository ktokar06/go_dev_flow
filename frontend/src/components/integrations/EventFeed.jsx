import { Link } from "lib/navigation";
import StatusChip from "components/common/StatusChip";
import { EVENT_STATUS } from "lib/labels";
import { formatDate, relativeTime } from "lib/format";
import { cn } from "lib/utils";

const DOTS = {
	success: "status-success",
	failed: "status-danger",
	warning: "status-warning",
	info: "status-info",
};

export default function EventFeed({ events, empty = "Событий пока нет" }) {
	if (!events.length) {
		return (
			<p className="py-6 text-center text-[11.5px] text-muted-foreground">
				{empty}
			</p>
		);
	}

	return (
		<ol className="relative space-y-3.5 before:absolute before:bottom-1 before:left-[3px] before:top-1 before:w-px before:bg-border">
			{events.map((event) => (
				<li key={event.id} className="relative flex gap-3 pl-4">
					<span
						className={cn(
							"absolute left-0 top-1.5 h-[7px] w-[7px] rounded-full ring-4 ring-card",
							DOTS[event.status] || DOTS.info,
						)}
					/>
					<Link
						to="/integrations/$eventId"
						params={{ eventId: event.id }}
						className="min-w-0 flex-1 rounded-lg transition hover:opacity-75"
					>
						<div className="flex flex-wrap items-center gap-2">
							<span className="num rounded border border-border px-1.5 py-0.5 text-[9.5px] uppercase tracking-wider text-muted-foreground">
								{event.source}
							</span>
							<StatusChip
								map={EVENT_STATUS}
								value={event.status}
								className="px-1.5 py-0.5 text-[9px]"
							/>
							<span className="num text-[10px] text-muted-foreground/70">
								{relativeTime(event.occurred_at)}
							</span>
						</div>
						<p className="mt-1 text-[12px] leading-snug text-foreground/85">
							{event.message}
						</p>
						<p className="mt-0.5 text-[10px] text-muted-foreground">
							{event.topic ? `${event.topic} · ` : ""}
							{event.project_name || "общий поток"} ·{" "}
							{formatDate(event.occurred_at, "d MMM, HH:mm")}
						</p>
					</Link>
				</li>
			))}
		</ol>
	);
}