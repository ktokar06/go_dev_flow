import {
	CalendarDays,
	Clock,
	ExternalLink,
	UserRound,
	Users,
} from "components/ui/icons";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import StatusChip from "components/common/StatusChip";
import AssigneeLink from "components/team/AssigneeLink";
import { MEETING_TYPE } from "lib/labels";
import { formatDate } from "lib/format";
import { externalHref } from "lib/urls";

function Line({ icon: Icon, label, value }) {
	return (
		<div className="rounded-lg border border-border/70 px-2.5 py-1.5">
			<p className="flex items-center gap-1 text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">
				<Icon className="h-3 w-3" strokeWidth={1.8} />
				{label}
			</p>
			<p className="mt-0.5 text-[11.5px] font-medium">{value || "-"}</p>
		</div>
	);
}

export function MeetingDetails({ meeting }) {
	const participants = meeting.participants || [];

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center gap-1.5">
				<StatusChip map={MEETING_TYPE} value={meeting.type} />
				{meeting.project_name && (
					<span className="chip-idle">{meeting.project_name}</span>
				)}
			</div>

			<div className="grid gap-2 sm:grid-cols-2">
				<Line
					icon={CalendarDays}
					label="Дата"
					value={formatDate(meeting.date, "d MMMM yyyy, EEEE")}
				/>
				<Line
					icon={Clock}
					label="Время"
					value={`${meeting.start_time || "-"} · ${meeting.duration ?? 30} мин`}
				/>
				<Line
					icon={UserRound}
					label="Организатор"
					value={meeting.organizer_name}
				/>
				<Line
					icon={Users}
					label="Участников"
					value={String(participants.length)}
				/>
			</div>

			<div>
				<p className="eyebrow">Состав команды</p>
				{participants.length ? (
					<div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1.5">
						{participants.map((name) => (
							<AssigneeLink
								key={name}
								name={name}
								showName
								size="xs"
								className="rounded-md bg-muted/60 px-1.5 py-0.5"
							/>
						))}
					</div>
				) : (
					<p className="mt-1 text-[11.5px] text-muted-foreground">
						Участники не указаны.
					</p>
				)}
			</div>

			<div>
				<p className="eyebrow">Описание</p>
				<p className="mt-1 whitespace-pre-line text-[12px] leading-relaxed text-foreground/85">
					{meeting.notes || "Описание не заполнено."}
				</p>
			</div>

			{externalHref(meeting.link) && (
				<a
					href={externalHref(meeting.link)}
					target="_blank"
					rel="noreferrer"
					className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-[11.5px] font-medium transition hover:border-foreground/25"
				>
					<ExternalLink className="h-3 w-3" />
					Ссылка на встречу
				</a>
			)}
		</div>
	);
}

export default function MeetingDetail({ meeting, open, onOpenChange }) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[620px]">
				<DialogHeader>
					<DialogTitle className="pr-6 text-left text-[16px]">
						{meeting?.title || "Встреча"}
					</DialogTitle>
				</DialogHeader>
				{meeting && <MeetingDetails meeting={meeting} />}
			</DialogContent>
		</Dialog>
	);
}