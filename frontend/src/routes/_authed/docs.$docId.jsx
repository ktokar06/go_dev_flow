import { useState } from "react";
import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { Check } from "components/ui/icons";
import { ArrowLeft } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import DocContent from "components/docs/DocContent";
import AttachmentPicker from "components/files/AttachmentPicker";
import AttachmentList from "components/files/AttachmentList";
import { useCollection } from "hooks/useCollection";
import { updateRecord } from "lib/records";
import { DOC_STATUS, DOC_TYPE } from "lib/labels";
import { formatDate } from "lib/format";

export const Route = createFileRoute("/_authed/docs/$docId")({
	head: () => ({ meta: [{ title: "Документ — GoDevFlow" }] }),
	component: DocumentPage,
});

function DocumentPage() {
	const { docId } = Route.useParams();
	const { items: docs, loading, reload } = useCollection("Document", { id: docId });
	const [busy, setBusy] = useState(false);
	const doc = docs.find((item) => item.id === docId);

	const setStatus = async (status) => {
		setBusy(true);
		try {
			await updateRecord("Document", doc.id, { status });
			await reload();
		} finally {
			setBusy(false);
		}
	};

	if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />;

	if (!doc) {
		return (
			<div className="space-y-4">
				<Link
					to="/docs"
					className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
				>
					<ArrowLeft className="h-3.5 w-3.5" /> К документации
				</Link>
				<EmptyState
					title="Документ не найден"
					hint="Возможно, он был удалён или ссылка устарела."
				/>
			</div>
		);
	}

	return (
		<div className="space-y-5">
			<Link
				to="/docs"
				className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground transition hover:text-foreground"
			>
				<ArrowLeft className="h-3.5 w-3.5" /> К документации
			</Link>

			<PageHeader
				eyebrow={doc.project_name || "Документ"}
				title={doc.title}
				description={doc.summary}
			>
				{doc.status !== "approved" ? (
					<ActionButton onClick={() => setStatus("approved")} disabled={busy}>
						<Check className="h-3.5 w-3.5" />
						{busy ? "Сохраняем…" : "Согласовать"}
					</ActionButton>
				) : (
					<ActionButton
						variant="outline"
						onClick={() => setStatus("in_review")}
						disabled={busy}
					>
						Вернуть на ревью
					</ActionButton>
				)}
			</PageHeader>

			<div className="flex flex-wrap items-center gap-2">
				<StatusChip map={DOC_TYPE} value={doc.type} />
				<StatusChip map={DOC_STATUS} value={doc.status} />
				<span className="num chip-idle">v{doc.version || "1.0"}</span>
				<span className="text-[11px] text-muted-foreground">
					{doc.owner_name || "Автор не указан"} · обновлён {formatDate(doc.updated_date)}
				</span>
			</div>

			<article className="panel max-w-3xl p-5 sm:p-6">
				<DocContent content={doc.content} />
			</article>

			<section className="panel max-w-3xl p-4">
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div>
						<h3 className="text-[13px] font-semibold">Файлы и папки</h3>
						<p className="mt-0.5 text-[11px] text-muted-foreground">
							Вложения любого формата — можно открыть или скачать.
						</p>
					</div>
					<AttachmentPicker
						attachments={doc.attachments || []}
						onChange={(attachments) => saveAttachments(doc, attachments, reload)}
					/>
				</div>
				<div className="mt-3">
					<AttachmentList
						attachments={doc.attachments || []}
						onRemove={(attachment) =>
							saveAttachments(
								doc,
								(doc.attachments || []).filter(
									(item) => item.file_uri !== attachment.file_uri,
								),
								reload,
							)
						}
						empty="Вложений пока нет — прикрепите файлы или целую папку."
					/>
				</div>
			</section>
		</div>
	);
}

async function saveAttachments(doc, attachments, reload) {
	await updateRecord("Document", doc.id, { attachments });
	await reload();
}
