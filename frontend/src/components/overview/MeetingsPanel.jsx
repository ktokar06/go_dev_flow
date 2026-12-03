import { useState } from "react";
import { useNavigate } from "lib/navigation";
import { format } from "lib/dates";
import { Plus } from "components/ui/icons";
import MiniCalendar from "components/shell/MiniCalendar";
import AgendaList from "components/overview/AgendaList";
import MeetingDetail from "components/calendar/MeetingDetail";
import Section from "components/common/Section";
import { DataBoundary } from "components/common/States";

export default function MeetingsPanel({
	meetings,
	loading,
	error,
	onRetry,
	today,
	index,
}) {
	const navigate = useNavigate();
	const [selected, setSelected] = useState(null);
	const [meeting, setMeeting] = useState(null);
	const day = selected || today;
	const dayKey = day ? format(day, "yyyy-MM-dd") : null;
	const newMeeting = () =>
		navigate({
			to: "/calendar/new",
			search: { date: dayKey || undefined },
		});
	const isToday = today && dayKey === format(today, "yyyy-MM-dd");
	const dayMeetings = meetings
		.filter((item) => item.date === dayKey)
		.map((item) => ({ ...item, time: item.start_time }))
		.sort((a, b) => (a.time || "").localeCompare(b.time || ""));

	return (
		<Section
			index={index}
			title="Календарь и встречи"
			action={
				<button
					type="button"
					onClick={newMeeting}
					className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold"
				>
					<Plus className="h-3.5 w-3.5" /> Назначить
				</button>
			}
		>
			<MiniCalendar
				anchor={today}
				meetings={meetings}
				selected={day}
				onSelect={setSelected}
			/>
			<div className="mt-5 border-t pt-4">
				<p className="eyebrow" aria-live="polite">
					{isToday || !day ? "Сегодня" : format(day, "d MMMM, EEEE")}
				</p>
				<div className="mt-1">
					<DataBoundary
						loading={loading}
						error={error}
						onRetry={onRetry}
						rows={2}
						errorTitle="Встречи не загрузились"
						empty={dayMeetings.length === 0}
						emptyState={
							<p className="py-3 text-[13px] text-muted-foreground">
								Встреч нет.{" "}
								<button
									type="button"
									onClick={newMeeting}
									className="font-medium text-foreground"
								>
									Назначить на этот день
								</button>
							</p>
						}
					>
						<AgendaList
							meetings={dayMeetings}
							onSelect={setMeeting}
						/>
					</DataBoundary>
				</div>
			</div>
			<MeetingDetail
				meeting={meeting}
				open={Boolean(meeting)}
				onOpenChange={(open) => !open && setMeeting(null)}
			/>
		</Section>
	);
}