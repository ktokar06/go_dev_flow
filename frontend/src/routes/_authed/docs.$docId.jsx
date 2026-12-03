import { useState } from "react";
import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { Check, ArrowLeft } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import { DataBoundary } from "components/common/States";
import { Field, TextInput, TextArea } from "components/common/FormFields";
import DocContent from "components/docs/DocContent";
import IssueActivity from "components/workitem/IssueActivity";
import AttachmentPicker from "components/files/AttachmentPicker";
import AttachmentList from "components/files/AttachmentList";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { createRecord, updateRecord } from "lib/records";
import { DOC_STATUS, DOC_TYPE } from "lib/labels";
import { formatDate } from "lib/format";

export const Route = createFileRoute("/_authed/docs/$docId")({
	head: () => ({ meta: [{ title: "Документ - GoDevFlow" }] }),
	component: DocumentPage,
});

function DocumentPage() {
	const { docId } = Route.useParams();
	const { user } = useAuth();
	const docs = useCollection("Document", { id: docId });
	const comments = useCollection("DocumentComment", {
		filter: { document_id: docId },
		filterKey: docId,
		sort: "created_date",
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [draft, setDraft] = useState(null);
	const doc = docs.items.find((item) => item.id === docId);
	const change = async (patch) => {
		if (busy) return false;
		setBusy(true);
		setError("");
		try {
			await updateRecord("Document", docId, patch);
			await docs.reload();
			return true;
		} catch (reason) {
			setError(
				reason.message ||
					"Не удалось сохранить документ. Попробуйте ещё раз.",
			);
			return false;
		} finally {
			setBusy(false);
		}
	};
	const save = async (event) => {
		event.preventDefault();
		if (await change(draft)) setDraft(null);
	};
	const comment = async (body) => {
		await createRecord("DocumentComment", { document_id: docId, body });
		await comments.reload();
	};
	const editable = doc?.status !== "approved";
	return (
		<DataBoundary
			loading={docs.loading}
			error={docs.error}
			onRetry={docs.retry}
		>
			{!doc ? (
				<EmptyState
					title="Документ не найден"
					hint="Возможно, он был удалён или ссылка устарела."
				/>
			) : (
				<div className="space-y-5">
					<Link
						to="/docs"
						className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"
					>
						<ArrowLeft className="h-3.5 w-3.5" /> К документации
					</Link>
					<PageHeader
						eyebrow={doc.project_name || "Документ"}
						title={doc.title}
					>
						{editable && (
							<ActionButton
								variant="outline"
								disabled={busy || Boolean(draft)}
								onClick={() =>
									setDraft({
										title: doc.title,
										summary: doc.summary || "",
										content: doc.content || "",
									})
								}
							>
								Редактировать документ
							</ActionButton>
						)}
						<ActionButton
							disabled={busy || Boolean(draft)}
							variant={editable ? "default" : "outline"}
							onClick={() =>
								change({
									status: editable ? "approved" : "in_review",
								})
							}
						>
							{editable && <Check className="h-3.5 w-3.5" />}
							{editable ? "Согласовать" : "Вернуть на ревью"}
						</ActionButton>
					</PageHeader>
					{error && (
						<p role="alert" className="text-sm text-destructive">
							{error}
						</p>
					)}
					<div className="flex flex-wrap items-center gap-2">
						<StatusChip map={DOC_TYPE} value={doc.type} />
						<StatusChip map={DOC_STATUS} value={doc.status} />
						<span className="num chip-idle">
							v{doc.version || "1.0"}
						</span>
						<span className="text-xs text-muted-foreground">
							{doc.owner_name || "Автор не указан"} · обновлён{" "}
							{formatDate(doc.updated_date)}
						</span>
					</div>
					<div className="max-w-3xl space-y-7">
						{draft && editable ? (
							<form onSubmit={save} className="space-y-4">
								<Field label="Название">
									<TextInput
										required
										value={draft.title}
										disabled={busy}
										onChange={(event) =>
											setDraft({
												...draft,
												title: event.target.value,
											})
										}
									/>
								</Field>
								<Field label="Описание">
									<TextArea
										value={draft.summary}
										disabled={busy}
										onChange={(event) =>
											setDraft({
												...draft,
												summary: event.target.value,
											})
										}
									/>
								</Field>
								<Field label="Текст документа">
									<TextArea
										rows={12}
										value={draft.content}
										disabled={busy}
										onChange={(event) =>
											setDraft({
												...draft,
												content: event.target.value,
											})
										}
									/>
								</Field>
								<div className="flex gap-2">
									<ActionButton
										type="submit"
										disabled={busy || !draft.title.trim()}
									>
										{busy
											? "Сохраняем…"
											: "Сохранить документ"}
									</ActionButton>
									<ActionButton
										variant="outline"
										disabled={busy}
										onClick={() => setDraft(null)}
									>
										Отмена
									</ActionButton>
								</div>
							</form>
						) : (
							<>
								<section className="space-y-2">
									<h2 className="text-base font-semibold">
										Описание
									</h2>
									<p className="whitespace-pre-wrap break-words text-sm">
										{doc.summary ||
											"Описание пока не добавлено."}
									</p>
								</section>
								<section className="space-y-2">
									<h2 className="text-base font-semibold">
										Текст документа
									</h2>
									<DocContent content={doc.content} />
								</section>
							</>
						)}
						{!editable && (
							<p className="text-sm text-muted-foreground">
								Документ согласован. Для изменения текста и
								вложений верните его на ревью.
							</p>
						)}
						<section className="space-y-3">
							<h2 className="text-base font-semibold">
								Файлы и папки
							</h2>
							{editable && (
								<AttachmentPicker
									attachments={doc.attachments || []}
									onChange={(attachments) =>
										change({ attachments })
									}
								/>
							)}
							<AttachmentList
								attachments={doc.attachments || []}
								onRemove={
									editable
										? (attachment) =>
												change({
													attachments: (
														doc.attachments || []
													).filter(
														(item) =>
															item.file_uri !==
															attachment.file_uri,
													),
												})
										: undefined
								}
								empty="Вложений пока нет."
							/>
						</section>
						<DataBoundary
							loading={comments.loading}
							error={comments.error}
							onRetry={comments.retry}
						>
							<IssueActivity
								comments={comments.items}
								currentUser={user?.full_name || user?.email}
								onComment={comment}
								historyAvailable={false}
							/>
						</DataBoundary>
					</div>
				</div>
			)}
		</DataBoundary>
	);
}