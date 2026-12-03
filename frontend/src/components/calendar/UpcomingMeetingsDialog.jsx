import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { MeetingDetails } from "components/calendar/MeetingDetail";
import { formatDate } from "lib/format";

export default function UpcomingMeetingsDialog({
	meetings = [],
	open,
	onOpenChange,
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[760px]">
				<DialogHeader>
					<DialogTitle className="pr-6 text-left text-[17px]">
						Ближайшие встречи
					</DialogTitle>
					<DialogDescription className="text-left text-[11.5px]">
						Все запланированные встречи: время, состав команды и
						повестка.
					</DialogDescription>
				</DialogHeader>

				{meetings.length === 0 ? (
					<p className="py-4 text-[12px] text-muted-foreground">
						Встреч не запланировано.
					</p>
				) : (
					<div className="space-y-3">
						{meetings.map((meeting) => (
							<section
								key={meeting.id}
								className="rounded-xl border border-border/70 p-3"
							>
								<div className="flex flex-wrap items-baseline justify-between gap-2">
									<h3 className="text-[13px] font-semibold">
										{meeting.title}
									</h3>
									<span className="num text-[10.5px] text-muted-foreground">
										{formatDate(
											meeting.date,
											"d MMM, EEEE",
										)}
										{meeting.start_time
											? ` · ${meeting.start_time}`
											: ""}
									</span>
								</div>
								<div className="mt-2.5">
									<MeetingDetails meeting={meeting} />
								</div>
							</section>
						))}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}