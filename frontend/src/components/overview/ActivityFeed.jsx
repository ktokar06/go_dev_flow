import { cn } from "lib/utils";

const DOTS = {
	success: "status-success",
	failed: "status-danger",
	info: "status-info",
};

export default function ActivityFeed({ events }) {
	if (!events.length)
		return (
			<p className="py-2 text-[13px] text-muted-foreground">
				Событий пайплайна пока нет.
			</p>
		);
	return (
		<ol className="relative space-y-3.5 before:absolute before:bottom-1 before:left-[3px] before:top-1 before:w-px before:bg-border">
			{events.map((event) => (
				<li key={event.id} className="relative flex gap-3 pl-4">
					<span
						className={cn(
							"absolute left-0 top-1.5 h-[7px] w-[7px] rounded-full ",
							DOTS[event.status] || DOTS.info,
						)}
					/>
					<div className="min-w-0 flex-1">
						<div className="flex items-center gap-2">
							<span className="chip-idle num uppercase">
								{event.source}
							</span>
							<span className="num text-[12px] text-muted-foreground">
								{event.time}
							</span>
						</div>
						<p className="mt-1 text-[14px] leading-snug [overflow-wrap:anywhere]">
							{event.message}
						</p>
					</div>
				</li>
			))}
		</ol>
	);
}