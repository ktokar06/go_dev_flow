import { FileCode2, GitBranch, MoreHorizontal } from "components/ui/icons";
import { Link } from "lib/navigation";
import StatusChip from "components/common/StatusChip";

const FILE_STATUS = {
	modified: { label: "Изменён", className: "chip-warn" },
	reviewed: { label: "Проверен", className: "chip-ok" },
	draft: { label: "Черновик", className: "chip-idle" },
};

export default function CodeFileList({ files = [], empty = "Файлов направления пока нет" }) {
	if (!files.length) {
		return <p className="py-8 text-center text-[11.5px] text-muted-foreground">{empty}</p>;
	}

	return (
		<div className="divide-y divide-border/60">
			{files.map((file) => (
				<Link
					key={file.id}
					to="/code/$fileId"
					params={{ fileId: file.id }}
					className="flex items-center gap-3 px-4 py-3 transition hover:bg-muted/30"
				>
					<span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
						<FileCode2 className="h-4 w-4" strokeWidth={1.7} />
					</span>
					<span className="min-w-0 flex-1">
						<span className="block truncate font-mono text-[11.5px] font-medium text-foreground">
							{file.path}
						</span>
						<span className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
							<span>{file.language}</span>
							<span>·</span>
							<span>{file.lines} строк</span>
							<span>·</span>
							<span className="inline-flex items-center gap-1">
								<GitBranch className="h-3 w-3" />
								{file.branch}
							</span>
						</span>
					</span>
					<StatusChip
						map={FILE_STATUS}
						value={file.status}
						className="hidden px-1.5 py-0.5 text-[9px] sm:inline-flex"
					/>
					<MoreHorizontal className="h-4 w-4 shrink-0 text-muted-foreground/60" />
				</Link>
			))}
		</div>
	);
}
