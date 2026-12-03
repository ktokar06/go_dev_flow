import {
	addMonths,
	eachDayOfInterval,
	endOfMonth,
	endOfWeek,
	format,
	isSameDay,
	isSameMonth,
	startOfMonth,
	startOfWeek,
	subMonths,
} from "lib/dates";
import { ChevronLeft, ChevronRight } from "components/ui/icons";
import { cn } from "lib/utils";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export default function MonthGrid({
	month,
	today,
	selected,
	meetings,
	onSelect,
	onChangeMonth,
}) {
	const days = eachDayOfInterval({
		start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
		end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
	});

	return (
		<section className="panel min-w-0 p-4" aria-label="Календарь месяца">
			<div className="flex items-center justify-between gap-2">
				<h2 className="text-[15px] font-semibold capitalize">
					{format(month, "LLLL yyyy")}
				</h2>
				<div className="flex items-center gap-1">
					<button
						type="button"
						className="min-h-11 px-2 text-sm"
						onClick={() => onSelect(today)}
					>
						Сегодня
					</button>
					<button
						type="button"
						aria-label="Предыдущий месяц"
						onClick={() => onChangeMonth(subMonths(month, 1))}
						className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition hover:text-foreground"
					>
						<ChevronLeft className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						aria-label="Следующий месяц"
						onClick={() => onChangeMonth(addMonths(month, 1))}
						className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition hover:text-foreground"
					>
						<ChevronRight className="h-3.5 w-3.5" />
					</button>
				</div>
			</div>

			<div className="mt-3 grid grid-cols-7 gap-1">
				{WEEKDAYS.map((day) => (
					<span
						key={day}
						className="pb-1 text-center text-[10px] font-medium text-muted-foreground"
					>
						{day}
					</span>
				))}

				{days.map((day) => {
					const key = format(day, "yyyy-MM-dd");
					const dayMeetings = meetings.filter(
						(meeting) => meeting.date === key,
					);
					const isSelected = selected && isSameDay(day, selected);
					const isToday = today && isSameDay(day, today);

					return (
						<button
							key={key}
							type="button"
							aria-label={format(day, "d MMMM yyyy")}
							aria-pressed={Boolean(isSelected)}
							aria-current={isToday ? "date" : undefined}
							onClick={() => onSelect(day)}
							className={cn(
								"calendar-day min-w-0 min-h-[76px] rounded-lg border p-1.5 text-left sm:min-h-[96px]",
								isSameMonth(day, month)
									? "border-border/70 bg-card"
									: "border-transparent bg-muted/20",
							)}
						>
							<span
								className={cn(
									"num inline-grid h-5 w-5 place-items-center rounded-md text-[10.5px]",
									isSameMonth(day, month)
										? "text-foreground/80"
										: "text-muted-foreground/50",
									isToday && "font-bold",
									isSelected &&
										"calendar-selected font-semibold",
								)}
							>
								{format(day, "d")}
							</span>

							<span className="mt-1 block space-y-0.5">
								{dayMeetings.slice(0, 2).map((meeting) => (
									<span
										key={meeting.id}
										className="block truncate rounded bg-accent/10 px-1 py-0.5 text-[9px] leading-tight text-foreground/80"
									>
										<span className="num mr-1 text-accent">
											{meeting.start_time}
										</span>
										{meeting.title}
									</span>
								))}
								{dayMeetings.length > 2 && (
									<span className="block pl-1 text-[9px] text-muted-foreground">
										+{dayMeetings.length - 2}
									</span>
								)}
							</span>
						</button>
					);
				})}
			</div>
		</section>
	);
}