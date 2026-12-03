import { useState } from "react";
import { useCollection } from "hooks/useCollection";
import { addComment } from "lib/activity";
import { DataBoundary } from "components/common/States";
import WorklogPanel from "components/workitem/WorklogPanel";
import IssueActivity from "components/workitem/IssueActivity";

export default function ActivityPanel({ entity, record, author, onChanged }) {
	const [tab, setTab] = useState("comments");
	const comments = useCollection(`${entity}Comment`, {
		filter: { [`${entity.toLowerCase()}_id`]: record.id },
	});
	const history = useCollection(`${entity}History`, {
		filter: { [`${entity.toLowerCase()}_id`]: record.id },
		filterKey: record.id,
	});
	return (
		<section className="panel space-y-4">
			<div
				className="flex flex-wrap gap-2"
				role="group"
				aria-label="Активность записи"
			>
				{[
					["comments", "Комментарии"],
					["history", "История"],
					["worklog", "Журнал работ"],
				].map(([key, label]) => (
					<button
						key={key}
						type="button"
						className="ds-btn ds-btn-subtle"
						aria-pressed={tab === key}
						onClick={() => setTab(key)}
					>
						{label}
					</button>
				))}
			</div>
			{tab === "comments" ? (
				<DataBoundary
					loading={comments.loading}
					error={comments.error}
					onRetry={comments.retry}
				>
					<IssueActivity
						comments={comments.items}
						historyAvailable={false}
						currentUser={author}
						onComment={async (text) => {
							await addComment(entity, record, author, text);
							await comments.reload();
							await onChanged?.();
						}}
					/>
				</DataBoundary>
			) : tab === "history" ? (
				<DataBoundary
					loading={history.loading}
					error={history.error}
					onRetry={history.retry}
				>
					<ol className="space-y-3">
						{history.items.map((item) => (
							<li key={item.id} className="text-sm">
								<strong>{item.author_name}</strong> ·{" "}
								{new Date(item.created_date).toLocaleString(
									"ru-RU",
								)}
								<p>
									{item.action}: {item.from_value || "-"} →{" "}
									{item.to_value || "-"}
								</p>
							</li>
						))}
					</ol>
					{!history.items.length && <p>Изменений пока нет.</p>}
				</DataBoundary>
			) : (
				<WorklogPanel
					entity={`${entity}Worklog`}
					parentField={`${entity.toLowerCase()}_id`}
					id={record.id}
					onSaved={onChanged}
				/>
			)}
		</section>
	);
}