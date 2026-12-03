import { useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { format, isSameDay, isValid, parseISO, startOfMonth } from "lib/dates";
import { CalendarDays, Clock, Plus, Trash2, Users } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import MonthGrid from "components/calendar/MonthGrid";
import MeetingDetail from "components/calendar/MeetingDetail";
import UpcomingMeetingsDialog from "components/calendar/UpcomingMeetingsDialog";
import { useCollection } from "hooks/useCollection";
import { useToday } from "hooks/useToday";
import { deleteRecord } from "lib/records";
import { MEETING_TYPE } from "lib/labels";

export const Route = createFileRoute("/_authed/calendar")({
	head: () => ({ meta: [{ title: "Календарь встреч - GoDevFlow" }] }),
	validateSearch: (search) => ({
		date:
			typeof search.date === "string" &&
			/^\d{4}-\d{2}-\d{2}$/.test(search.date) &&
			isValid(parseISO(search.date))
				? search.date
				: undefined,
	}),
	component: CalendarPage,
});

function CalendarPage() {
	const navigate = useNavigate();
	const today = useToday();
	const { date } = Route.useSearch();
	const [detail, setDetail] = useState(null);
	const [upcomingOpen, setUpcomingOpen] = useState(false);

	const [actionError, setActionError] = useState("");
	const [removing, setRemoving] = useState("");
	const {
		items: meetings,
		loading,
		error,
		reload,
	} = useCollection("Meeting", { sort: "date" });

	const selectedDay = date ? parseISO(date) : today;
	const month = selectedDay ? startOfMonth(selectedDay) : null;
	const selectDay = (day) => {
		navigate({
			to: "/calendar",
			search: { date: format(day, "yyyy-MM-dd") },
			replace: true,
		});
	};
	const dayKey = selectedDay ? format(selectedDay, "yyyy-MM-dd") : "";
	const dayMeetings = meetings
		.filter((meeting) => meeting.date === dayKey)
		.sort((a, b) => (a.start_time || "").localeCompare(b.start_time || ""));

	const upcoming = meetings
		.filter(
			(meeting) =>
				meeting.date >= (today ? format(today, "yyyy-MM-dd") : ""),
		)
		.slice(0, 5);

	const remove = async (meeting) => {
		if (removing) return;
		setRemoving(meeting.id);
		setActionError("");
		try {
			await deleteRecord("Meeting", meeting.id);
			await reload();
		} catch (reason) {
			setActionError(reason.message || "Не удалось удалить встречу.");
		} finally {
			setRemoving("");
		}
	};

	if (!month)
		return <div className="h-72 animate-pulse rounded-2xl bg-muted/60" />;

	return (
		<div className="space-y-5">
			<PageHeader
				eyebrow="Команда"
				title="Календарь встреч"
				description="Синки, ревью, один-на-один с лидом и демо: расписание команды в одном месте."
			>
				<ActionButton
					onClick={() =>
						navigate({
							to: "/calendar/new",
							search: { date: dayKey },
						})
					}
				>
					<Plus className="h-3.5 w-3.5" />
					Добавить встречу
				</ActionButton>
			</PageHeader>

			{(error || actionError) && (
				<p role="alert" className="text-sm text-destructive">
					{actionError || error.message}
				</p>
			)}
			<div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
				<MonthGrid
					month={month}
					today={today}
					selected={selectedDay}
					meetings={meetings}
					onSelect={selectDay}
					onChangeMonth={(next) => selectDay(startOfMonth(next))}
				/>

				<div className="space-y-4">
					<section className="panel p-4">
						<div className="flex items-center justify-between">
							<h3
								aria-live="polite"
								className="text-[13px] font-semibold"
							>
								{selectedDay
									? format(selectedDay, "d MMMM, EEEE")
									: "День"}
							</h3>
							{today &&
								selectedDay &&
								isSameDay(selectedDay, today) && (
									<span className="chip-ok px-1.5 py-0.5 text-[9.5px]">
										Сегодня
									</span>
								)}
						</div>

						{loading ? (
							<div className="mt-3 space-y-2">
								{[0, 1].map((key) => (
									<div
										key={key}
										className="h-16 animate-pulse rounded-lg bg-muted/60"
									/>
								))}
							</div>
						) : dayMeetings.length === 0 ? (
							<p className="mt-3 text-[11.5px] text-muted-foreground">
								На этот день встреч нет.
							</p>
						) : (
							<ul className="mt-3 space-y-2">
								{dayMeetings.map((meeting) => (
									<li
										key={meeting.id}
										className="rounded-lg border border-border/70 p-2.5"
									>
										<div className="flex items-start justify-between gap-2">
											<button
												type="button"
												onClick={() =>
													setDetail(meeting)
												}
												aria-label={`Открыть встречу ${meeting.title}`}
												className="min-w-0 flex-1 text-left transition hover:text-accent"
											>
												<span className="block truncate text-[12px] font-medium">
													{meeting.title}
												</span>
												<span className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
													<span className="num inline-flex items-center gap-1">
														<Clock className="h-3 w-3" />
														{meeting.start_time} ·{" "}
														{meeting.duration} мин
													</span>
													<span className="inline-flex items-center gap-1">
														<Users className="h-3 w-3" />
														{
															(
																meeting.participants ||
																[]
															).length
														}
													</span>
													<StatusChip
														map={MEETING_TYPE}
														value={meeting.type}
														className="px-1.5 py-0.5 text-[9px]"
													/>
												</span>
											</button>
											<button
												type="button"
												onClick={() => remove(meeting)}
												disabled={Boolean(removing)}
												aria-label={`Удалить встречу ${meeting.title}`}
												className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-foreground transition hover:text-foreground"
											>
												<Trash2 className="h-3 w-3" />
											</button>
										</div>
										{(meeting.participants || []).length >
											0 && (
											<p className="mt-1.5 truncate text-[10px] text-muted-foreground">
												{meeting.participants.join(
													", ",
												)}
											</p>
										)}
										{meeting.notes && (
											<p className="mt-1 line-clamp-2 text-[10.5px] text-muted-foreground">
												{meeting.notes}
											</p>
										)}
									</li>
								))}
							</ul>
						)}
					</section>

					<section className="panel p-4">
						<div className="flex items-center justify-between gap-2">
							<h3 className="text-[13px] font-semibold">
								Ближайшие встречи
							</h3>
							<button
								type="button"
								onClick={() => setUpcomingOpen(true)}
								className="shrink-0 text-[10.5px] font-medium text-muted-foreground transition hover:text-foreground"
							>
								Все встречи →
							</button>
						</div>
						{upcoming.length === 0 ? (
							<div className="mt-3">
								<EmptyState
									icon={CalendarDays}
									title="Встреч не запланировано"
									hint="Добавьте синк или ревью на этой неделе."
								/>
							</div>
						) : (
							<ul className="mt-3 space-y-2">
								{upcoming.map((meeting) => (
									<li key={meeting.id}>
										<button
											type="button"
											onClick={() =>
												setUpcomingOpen(true)
											}
											aria-label={`Все встречи, открыть ${meeting.title}`}
											className="flex w-full items-start gap-2 rounded-lg px-1 py-1 text-left"
										>
											<span className="num w-10 shrink-0 text-[10.5px] text-muted-foreground">
												{meeting.start_time}
											</span>
											<span className="min-w-0 flex-1">
												<span className="block truncate text-[11.5px] font-medium">
													{meeting.title}
												</span>
												<span className="num block text-[10px] text-muted-foreground">
													{format(
														meeting.date,
														"d MMM",
													)}{" "}
													·{" "}
													{meeting.project_name ||
														"общая"}
												</span>
											</span>
										</button>
									</li>
								))}
							</ul>
						)}
					</section>
				</div>
			</div>

			<MeetingDetail
				meeting={detail}
				open={Boolean(detail)}
				onOpenChange={(value) => !value && setDetail(null)}
			/>
			<UpcomingMeetingsDialog
				meetings={meetings}
				open={upcomingOpen}
				onOpenChange={setUpcomingOpen}
			/>
		</div>
	);
}