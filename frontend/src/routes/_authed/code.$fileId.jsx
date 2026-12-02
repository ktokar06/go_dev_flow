import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { Copy, FileCode2, GitBranch, ListChecks } from "components/ui/icons";
import { ArrowLeft } from "components/ui/icons";
import { useEffect, useState } from "react";
import PageHeader from "components/common/PageHeader";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import ActionButton from "components/common/ActionButton";
import { entities } from "api/client";

export const Route = createFileRoute("/_authed/code/$fileId")({
	head: () => ({ meta: [{ title: "Код — GoDevFlow" }] }),
	component: CodeFilePage,
});

const FILE_STATUS = {
	modified: { label: "Изменён", className: "chip-warn" },
	reviewed: { label: "Проверен", className: "chip-ok" },
	draft: { label: "Черновик", className: "chip-idle" },
};

function CodeFilePage() {
	const { fileId } = Route.useParams();
	const [file, setFile] = useState(null);
	const [loading, setLoading] = useState(true);
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		let alive = true;
		setLoading(true);
		entities.CodeFile.get(fileId)
			.then((item) => alive && setFile(item))
			.catch(() => alive && setFile(null))
			.finally(() => alive && setLoading(false));
		return () => {
			alive = false;
		};
	}, [fileId]);

	if (loading) return <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />;
	if (!file)
		return (
			<div className="space-y-4">
				<Link
					to="/projects"
					className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
				>
					<ArrowLeft className="h-3.5 w-3.5" /> К проектам
				</Link>
				<EmptyState
					icon={FileCode2}
					title="Файл не найден"
					hint="Возможно, он был удалён."
				/>
			</div>
		);

	const lines = (file.content || "").split("\n");
	const copy = async () => {
		await navigator.clipboard?.writeText(file.content || "");
		setCopied(true);
		setTimeout(() => setCopied(false), 1500);
	};

	return (
		<div className="space-y-5">
			{file.project_id ? (
				<Link
					to="/projects/$projectId"
					params={{ projectId: file.project_id }}
					className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
				>
					<ArrowLeft className="h-3.5 w-3.5" /> К проекту
				</Link>
			) : (
				<Link
					to="/projects"
					className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
				>
					<ArrowLeft className="h-3.5 w-3.5" /> К проектам
				</Link>
			)}
			<PageHeader
				eyebrow={file.stream || "Код"}
				title={file.path.split("/").pop()}
				description={file.path}
			>
				<StatusChip map={FILE_STATUS} value={file.status} />
			</PageHeader>
			<div className="flex flex-wrap items-center gap-4 text-[11.5px] text-muted-foreground">
				<span className="inline-flex items-center gap-1.5">
					<GitBranch className="h-3.5 w-3.5" />
					{file.branch || "main"}
				</span>
				<span>{file.language}</span>
				<span>{lines.length} строк</span>
				{file.task_id && (
					<Link
						to="/tasks/$taskId"
						params={{ taskId: file.task_id }}
						className="inline-flex items-center gap-1.5 hover:text-foreground"
					>
						<ListChecks className="h-3.5 w-3.5" />
						Связанная задача →
					</Link>
				)}
				<ActionButton variant="ghost" size="sm" onClick={copy}>
					<Copy className="h-3 w-3" />
					{copied ? "Скопировано" : "Копировать"}
				</ActionButton>
			</div>
			<section className="overflow-hidden rounded-[16px] bg-[#111111] text-[#f2f1ec]">
				{file.content ? (
					<pre className="max-h-[70vh] overflow-auto py-3 font-mono text-[11.5px] leading-[1.7]">
						<code>
							{lines.map((line, index) => (
								<div key={index} className="flex">
									<span className="w-12 shrink-0 select-none pr-4 text-right text-white/30">
										{index + 1}
									</span>
									<span className="whitespace-pre pr-4">{line || " "}</span>
								</div>
							))}
						</code>
					</pre>
				) : (
					<p className="p-6 text-[12px] text-white/60">
						Содержимое файла пока не загружено.
					</p>
				)}
			</section>
		</div>
	);
}
