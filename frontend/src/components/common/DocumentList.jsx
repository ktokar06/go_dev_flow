import { Link } from "lib/navigation";
import { FileText } from "components/ui/icons";
import StatusChip from "components/common/StatusChip";
import EmptyState from "components/common/EmptyState";
import { DOC_STATUS, DOC_TYPE } from "lib/labels";
import { formatDate } from "lib/format";

export default function DocumentList({ documents }) {
	if (!documents.length)
		return (
			<EmptyState
				icon={FileText}
				title="Документы не найдены"
				hint="Измените фильтр или создайте первый документ проекта."
			/>
		);
	return (
		<div className="panel !p-0 divide-y divide-border/60 overflow-hidden">
			{documents.map((doc) => (
				<Link
					key={doc.id}
					to="/docs/$docId"
					params={{ docId: doc.id }}
					className="flex flex-wrap items-center gap-3 px-4 py-3"
				>
					<FileText
						aria-hidden="true"
						className="h-4 w-4 shrink-0 text-muted-foreground"
					/>
					<div className="min-w-0 flex-1">
						<div className="flex flex-wrap items-center gap-2">
							<StatusChip map={DOC_TYPE} value={doc.type} />
							<span className="num text-xs text-muted-foreground">
								v{doc.version || "1.0"}
							</span>
							{!!doc.attachments?.length && (
								<span className="chip-idle text-xs">
									файлов: {doc.attachments.length}
								</span>
							)}
						</div>
						<p className="mt-1 truncate text-sm font-medium">
							{doc.title}
						</p>
						{doc.summary && (
							<p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
								{doc.summary}
							</p>
						)}
					</div>
					<div className="hidden w-40 shrink-0 text-xs text-muted-foreground md:block">
						<p className="truncate">
							{doc.project_name || "Без проекта"}
						</p>
						<p className="truncate">
							{doc.owner_name || "Автор не указан"}
						</p>
					</div>
					<StatusChip
						map={DOC_STATUS}
						value={doc.status}
						className="shrink-0"
					/>
					<span className="num hidden w-20 shrink-0 text-right text-xs text-muted-foreground lg:block">
						{formatDate(doc.updated_date, "d MMM")}
					</span>
				</Link>
			))}
		</div>
	);
}