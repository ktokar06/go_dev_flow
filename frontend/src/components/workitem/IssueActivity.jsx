import { useState } from "react";
import { Avatar, STATUS_CATEGORY } from "components/workitem/IssueBits";
import { relativeTime } from "lib/format";

const label = (value) => STATUS_CATEGORY[value]?.label || value || "-";
const HISTORY_FIELDS = {
	title: "Название",
	description: "Описание",
	status: "Статус",
	priority: "Приоритет",
	assignee_id: "Исполнитель",
	assignee_name: "Имя исполнителя",
	project_id: "Проект",
	project_name: "Название проекта",
	sprint_id: "Спринт",
	sprint: "Название спринта",
	parent_id: "Родительская задача",
	estimate_hours: "Оценка времени",
	spent_hours: "Учтённое время",
	blocked: "Блокировка",
	due_date: "Срок",
	stream: "Направление",
	environment: "Окружение",
	version: "Версия",
	name: "Название",
	notes: "Примечания",
	approval: "Согласование",
	deployment: "Поставка",
	type: "Тип",
	labels: "Метки",
	story_points: "Story points",
	archived_at: "Архивация",
	reporter_name: "Автор",
	issue_key: "Ключ задачи",
};

export default function IssueActivity({
	comments,
	history = [],
	currentUser,
	onComment,
	historyAvailable = true,
}) {
	const [tab, setTab] = useState("comments");
	const [draft, setDraft] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const all = [
		...comments.map((item) => ({ ...item, kind: "comment" })),
		...history.map((item) => ({ ...item, kind: "history" })),
	].sort((a, b) =>
		String(b.created_date).localeCompare(String(a.created_date)),
	);
	const items =
		tab === "all"
			? all
			: all.filter(
					(item) =>
						item.kind ===
						(tab === "comments" ? "comment" : "history"),
				);

	const submit = async (event) => {
		event.preventDefault();
		if (busy || !draft.trim()) return;
		setBusy(true);
		setError("");
		try {
			await onComment(draft.trim());
			setDraft("");
		} catch (reason) {
			setError(reason.message || "Не удалось сохранить комментарий.");
		} finally {
			setBusy(false);
		}
	};

	return (
		<section>
			<div className="flex flex-wrap items-center gap-4">
				<h2 className="text-[16px] font-semibold">Активность</h2>
				<div
					role="group"
					aria-label="Показать"
					className="flex flex-wrap gap-1"
				>
					{[
						["all", "Все"],
						["comments", `Комментарии · ${comments.length}`],
						["history", `История · ${history.length}`],
					]
						.filter(
							([key]) => historyAvailable || key === "comments",
						)
						.map(([key, text]) => (
							<button
								key={key}
								type="button"
								aria-pressed={tab === key}
								onClick={() => setTab(key)}
								className="ds-btn ds-btn-subtle h-7 px-2 text-[13px]"
							>
								{text}
							</button>
						))}
				</div>
			</div>
			{onComment && (
				<form onSubmit={submit} className="mt-4 flex items-start gap-3">
					<Avatar name={currentUser} size={32} />
					<div className="min-w-0 flex-1">
						<label className="sr-only" htmlFor="activity-comment">
							Добавить комментарий
						</label>
						<textarea
							id="activity-comment"
							value={draft}
							onChange={(event) => setDraft(event.target.value)}
							rows={2}
							placeholder="Добавить комментарий…"
							className="w-full resize-y py-1.5 text-[14px]"
						/>
						{draft.trim() && (
							<div className="mt-2 flex gap-2">
								<button
									type="submit"
									disabled={busy}
									className="ds-btn ds-btn-primary"
								>
									Сохранить
								</button>
								<button
									type="button"
									onClick={() => setDraft("")}
									className="ds-btn ds-btn-subtle"
								>
									Отмена
								</button>
							</div>
						)}
					</div>
				</form>
			)}
			{error && (
				<p role="alert" className="mt-2 text-sm text-destructive">
					{error}
				</p>
			)}
			<ol className="mt-5 space-y-5">
				{items.map((item) => (
					<li key={`${item.kind}-${item.id}`} className="flex gap-3">
						<Avatar name={item.author_name} size={32} />
						<div className="min-w-0 flex-1">
							<p className="text-[13px]">
								<span className="font-semibold">
									{item.author_name}
								</span>
								{item.kind === "history" && (
									<>
										{" "}
										{HISTORY_FIELDS[item.action] ||
											item.action}
										{item.from_value || item.to_value ? (
											<>
												:{" "}
												<span className="text-muted-foreground">
													{label(item.from_value)}
												</span>{" "}
												→{" "}
												<span className="font-medium">
													{label(item.to_value)}
												</span>
											</>
										) : null}
									</>
								)}
								<span className="ml-2 text-[12px] text-muted-foreground">
									{relativeTime(item.created_date)}
								</span>
							</p>
							{item.kind === "comment" && (
								<p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed">
									{item.body}
								</p>
							)}
						</div>
					</li>
				))}
				{!items.length && (
					<li className="text-[13px] text-muted-foreground">
						Пока пусто.
					</li>
				)}
			</ol>
		</section>
	);
}