import { Clock, Users } from "components/ui/icons";

const TYPES = {
	sync: "Синк",
	review: "Ревью",
	one_on_one: "1:1",
	planning: "Планирование",
	demo: "Демо",
	retrospective: "Ретро",
};

export default function AgendaList({
	meetings,
	empty = "Встреч нет",
	onSelect,
}) {
	if (!meetings.length) {
		return (
			<p className="py-3 text-[13px] text-muted-foreground">{empty}</p>
		);
	}

	return (
		<ul className="divide-y">
			{meetings.map((meeting) => {
				const participants = Array.isArray(meeting.participants)
					? meeting.participants.length
					: meeting.participants || 0;

				return (
					<li key={meeting.id}>
						<button
							type="button"
							onClick={() => onSelect?.(meeting)}
							className="flex min-h-11 w-full items-start gap-3 py-2.5 text-left"
						>
							<span className="num w-10 shrink-0 pt-0.5 text-[13px] font-medium text-foreground/80">
								{meeting.time || meeting.start_time}
							</span>
							<span className="min-w-0 flex-1">
								<span className="block truncate text-[14px] font-medium leading-snug">
									{meeting.title}
								</span>
								<span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
									<span className="inline-flex items-center gap-1">
										<Clock
											aria-hidden="true"
											className="h-3 w-3"
										/>
										{meeting.duration} мин
									</span>
									<span className="inline-flex items-center gap-1">
										<Users
											aria-hidden="true"
											className="h-3 w-3"
										/>
										<span className="sr-only">
											участников:
										</span>
										{participants}
									</span>
									<span className="chip-idle">
										{TYPES[meeting.type] || "Встреча"}
									</span>
								</span>
							</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}