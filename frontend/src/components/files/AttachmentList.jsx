import { useState } from "react";
import {
	Download,
	ExternalLink,
	FileText,
	Folder as FolderIcon,
	Trash2,
} from "components/ui/icons";
import {
	downloadAll,
	downloadAttachment,
	formatSize,
	groupByFolder,
	openAttachment,
	relativeName,
} from "lib/files";

function Row({ attachment, onRemove }) {
	const [busy, setBusy] = useState(false);

	const run = async (action) => {
		setBusy(true);
		try {
			await action(attachment);
		} finally {
			setBusy(false);
		}
	};

	return (
		<li className="flex items-center gap-2 px-3 py-2">
			<FileText
				className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
				strokeWidth={1.8}
			/>
			<div className="min-w-0 flex-1">
				<p className="truncate text-[11.5px] font-medium">
					{relativeName(attachment)}
				</p>
				<p className="num text-[9.5px] text-muted-foreground">
					{formatSize(attachment.size) || "файл"}
				</p>
			</div>
			<button
				type="button"
				onClick={() => run(openAttachment)}
				disabled={busy}
				title="Открыть"
				aria-label={`Открыть ${attachment.name}`}
				className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:text-foreground disabled:opacity-40"
			>
				<ExternalLink className="h-3.5 w-3.5" />
			</button>
			<button
				type="button"
				onClick={() => run(downloadAttachment)}
				disabled={busy}
				title="Скачать"
				aria-label={`Скачать ${attachment.name}`}
				className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:text-foreground disabled:opacity-40"
			>
				<Download className="h-3.5 w-3.5" />
			</button>
			{onRemove && (
				<button
					type="button"
					onClick={() => onRemove(attachment)}
					title="Убрать"
					aria-label={`Убрать ${attachment.name}`}
					className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:text-foreground"
				>
					<Trash2 className="h-3.5 w-3.5" />
				</button>
			)}
		</li>
	);
}

export default function AttachmentList({
	attachments = [],
	onRemove,
	empty = "Файлов пока нет.",
}) {
	if (!attachments.length) {
		return (
			<p className="py-2 text-[11.5px] text-muted-foreground">{empty}</p>
		);
	}

	const groups = groupByFolder(attachments);
	const root = groups.find((group) => group.folder === "");
	const folders = groups.filter((group) => group.folder);

	return (
		<div className="space-y-2.5">
			{folders.map((group) => (
				<div
					key={group.folder}
					className="overflow-hidden rounded-xl border border-border/70"
				>
					<div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/30 px-3 py-1.5">
						<span className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-medium">
							<FolderIcon
								className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
								strokeWidth={1.8}
							/>
							<span className="truncate">{group.folder}</span>
							<span className="num text-[9.5px] text-muted-foreground">
								{group.items.length}
							</span>
						</span>
						<button
							type="button"
							onClick={() => downloadAll(group.items)}
							className="shrink-0 rounded-md border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition hover:text-foreground"
						>
							Скачать папку
						</button>
					</div>
					<ul className="divide-y divide-border/60">
						{group.items.map((item) => (
							<Row
								key={item.file_uri}
								attachment={item}
								onRemove={onRemove}
							/>
						))}
					</ul>
				</div>
			))}

			{root && (
				<ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
					{root.items.map((item) => (
						<Row
							key={item.file_uri}
							attachment={item}
							onRemove={onRemove}
						/>
					))}
				</ul>
			)}
		</div>
	);
}