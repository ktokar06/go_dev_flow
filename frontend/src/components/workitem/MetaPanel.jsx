import { useEffect, useState } from "react";
import AssigneeLink from "components/team/AssigneeLink";
import { formatDate } from "lib/format";

function Row({ label, children }) {
	return (
		<div className="flex items-start justify-between gap-3 border-b border-border/60 py-2 last:border-b-0">
			<span className="shrink-0 pt-1 text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
				{label}
			</span>
			<div className="min-w-0 flex-1 text-right">{children}</div>
		</div>
	);
}

const inputClass =
	"w-full rounded-md border border-border bg-card px-2 py-1 text-right text-[11.5px] outline-none transition focus:border-foreground/30";

export default function MetaPanel({ record, members = [], onPatch }) {
	const [labels, setLabels] = useState((record.labels || []).join(", "));
	const [team, setTeam] = useState(record.team || "");

	useEffect(() => {
		setLabels((record.labels || []).join(", "));
		setTeam(record.team || "");
	}, [record.id, record.labels, record.team]);

	const saveLabels = () => {
		const next = labels
			.split(",")
			.map((item) => item.trim())
			.filter(Boolean);
		if (next.join(",") !== (record.labels || []).join(","))
			onPatch({ labels: next });
	};

	const saveTeam = () => {
		if (team.trim() !== (record.team || "")) onPatch({ team: team.trim() });
	};

	return (
		<section className="panel p-4">
			<h3 className="text-[13px] font-semibold">Сведения</h3>
			<div className="mt-1.5">
				<Row label="Исполнитель">
					<select
						value={record.assignee_name || ""}
						onChange={(event) =>
							onPatch({ assignee_name: event.target.value })
						}
						aria-label="Исполнитель"
						className={inputClass}
					>
						<option value="">Не назначен</option>
						{members.map((member) => (
							<option key={member.id} value={member.name}>
								{member.name}
							</option>
						))}
						{record.assignee_name &&
							!members.some(
								(m) => m.name === record.assignee_name,
							) && (
								<option value={record.assignee_name}>
									{record.assignee_name}
								</option>
							)}
					</select>
					{record.assignee_name && (
						<AssigneeLink
							name={record.assignee_name}
							showName
							size="xs"
							className="mt-1 text-muted-foreground"
						/>
					)}
				</Row>

				<Row label="Автор">
					<span className="text-[11.5px] font-medium">
						{record.author_name || "-"}
					</span>
				</Row>

				<Row label="Метки">
					<input
						value={labels}
						onChange={(event) => setLabels(event.target.value)}
						onBlur={saveLabels}
						onKeyDown={(event) =>
							event.key === "Enter" &&
							(event.preventDefault(), saveLabels())
						}
						placeholder="не заданы"
						className={inputClass}
					/>
				</Row>

				<Row label="Команда">
					<input
						value={team}
						onChange={(event) => setTeam(event.target.value)}
						onBlur={saveTeam}
						onKeyDown={(event) =>
							event.key === "Enter" &&
							(event.preventDefault(), saveTeam())
						}
						placeholder="не задана"
						className={inputClass}
					/>
				</Row>

				<Row label="Начало">
					<input
						type="date"
						value={record.start_date || ""}
						onChange={(event) =>
							onPatch({ start_date: event.target.value })
						}
						aria-label="Начало"
						className={inputClass}
					/>
				</Row>

				<Row label="Срок">
					<input
						type="date"
						value={record.due_date || ""}
						onChange={(event) =>
							onPatch({ due_date: event.target.value })
						}
						aria-label="Срок исполнения"
						className={inputClass}
					/>
				</Row>

				<Row label="Окончание">
					<input
						type="date"
						value={(record.closed_at || "").slice(0, 10)}
						onChange={(event) =>
							onPatch({ closed_at: event.target.value })
						}
						aria-label="Окончание"
						className={inputClass}
					/>
				</Row>

				<Row label="Обновлено">
					<span className="num text-[11px] text-muted-foreground">
						{formatDate(record.updated_date, "d MMM yyyy, HH:mm")}
					</span>
				</Row>

				<Row label="ID">
					<span className="num text-[11px] text-muted-foreground">
						#{record.id?.slice(0, 8)}
					</span>
				</Row>
			</div>
		</section>
	);
}