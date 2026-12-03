import StatusChip from "components/common/StatusChip";
import { RUN_STATUS } from "lib/labels";
import { formatDate } from "lib/format";

export default function RunCard({ run }) {
	const total = run.total || 0;
	const passed = run.passed || 0;
	const failed = run.failed || 0;
	const percent = total ? Math.round((passed / total) * 100) : 0;

	return (
		<div className="rounded-xl border border-border/70 bg-card p-3">
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<p className="truncate text-[12.5px] font-medium">
						{run.name}
					</p>
					<p className="num mt-0.5 text-[10px] text-muted-foreground">
						{run.build || "без сборки"} · {run.environment} ·{" "}
						{formatDate(run.started_at, "d MMM, HH:mm")}
					</p>
				</div>
				<StatusChip
					map={RUN_STATUS}
					value={run.status}
					className="shrink-0"
				/>
			</div>

			<div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
				<div
					className={
						failed > 0
							? "h-full rounded-full status-danger"
							: "h-full rounded-full status-success"
					}
					style={{ width: `${percent}%` }}
				/>
			</div>

			<div className="mt-2 flex items-center justify-between text-[10.5px]">
				<span className="num text-muted-foreground">
					{passed} / {total} пройдено
				</span>
				<span className="flex items-center gap-2">
					{failed > 0 && (
						<span className="num text-red-600">{failed} упало</span>
					)}
					<span className="num text-muted-foreground">
						{run.duration || "-"}
					</span>
				</span>
			</div>
		</div>
	);
}