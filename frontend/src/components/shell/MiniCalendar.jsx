import { useMemo, useState } from "react";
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
} from "lib/dates";
import { ChevronLeft, ChevronRight } from "components/ui/icons";
import { cn } from "lib/utils";

const WEEKDAYS = ["П", "В", "С", "Ч", "П", "С", "В"];

export default function MiniCalendar({
	anchor,
	meetings = [],
	selected,
	onSelect,
}) {
	const [offset, setOffset] = useState(0);

	const month = useMemo(
		() => (anchor ? addMonths(startOfMonth(anchor), offset) : null),
		[anchor, offset],
	);

	const days = useMemo(() => {
		if (!month) return [];
		return eachDayOfInterval({
			start: startOfWeek(month, { weekStartsOn: 1 }),
			end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
		});
	}, [month]);

	if (!month) {
		return (
			<div className="h-[250px] animate-pulse rounded-xl bg-muted/60" />
		);
	}

	const marked = (day) =>
		meetings.some((meeting) => meeting.date === format(day, "yyyy-MM-dd"));
	const choose = (day) => {
		setOffset(
			(day.getFullYear() - anchor.getFullYear()) * 12 +
				day.getMonth() -
				anchor.getMonth(),
		);
		onSelect?.(day);
	};

	return (
		<div className="app-mini-calendar">
			<div className="flex items-center justify-between">
				<p className="text-[13px] font-medium capitalize">
					{format(month, "LLLL yyyy")}
				</p>
				<div className="flex items-center gap-1">
					<button
						type="button"
						aria-label="Предыдущий месяц"
						onClick={() => setOffset((value) => value - 1)}
						className="grid h-11 w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground"
					>
						<ChevronLeft className="h-3.5 w-3.5" />
					</button>
					<button
						type="button"
						aria-label="Следующий месяц"
						onClick={() => setOffset((value) => value + 1)}
						className="grid h-11 w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground"
					>
						<ChevronRight className="h-3.5 w-3.5" />
					</button>
				</div>
			</div>

			<div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
				{WEEKDAYS.map((day, index) => (
					<span
						key={`${day}-${index}`}
						className="pb-1 text-xs font-medium text-muted-foreground"
					>
						{day}
					</span>
				))}
				{days.map((day) => {
					const isSelected = selected && isSameDay(day, selected);
					const isToday = anchor && isSameDay(day, anchor);
					return (
						<button
							key={day.toISOString()}
							type="button"
							aria-label={format(day, "d MMMM yyyy")}
							aria-pressed={Boolean(isSelected)}
							onClick={() => choose(day)}
							className={cn(
								"relative grid h-11 w-full min-w-0 place-items-center rounded-lg text-sm",
								!isSameMonth(day, month) &&
									"text-muted-foreground",
								isSameMonth(day, month) &&
									!isSelected &&
									"text-foreground/80",
								isToday &&
									!isSelected &&
									"font-semibold text-accent",
								isSelected && "calendar-selected font-semibold",
							)}
						>
							{format(day, "d")}
							{marked(day) && (
								<span
									className={cn(
										"absolute bottom-1 h-1 w-1 rounded-full",
										"bg-accent",
									)}
								/>
							)}
						</button>
					);
				})}
			</div>

			<div className="mt-2 flex items-center justify-between border-t border-border/70 pt-2">
				<button
					type="button"
					onClick={() => {
						setOffset(0);
						onSelect?.(anchor);
					}}
					className="min-h-11 text-sm font-medium text-muted-foreground hover:text-foreground"
				>
					Встречи на сегодня
				</button>
				<span className="num text-[11px] text-muted-foreground">
					{meetings.length}
				</span>
			</div>
		</div>
	);
}