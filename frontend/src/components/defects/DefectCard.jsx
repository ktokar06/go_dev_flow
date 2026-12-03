import { Link } from "lib/navigation";
import { Bug } from "components/ui/icons";
import StatusChip from "components/common/StatusChip";
import { Avatar } from "components/workitem/IssueBits";
import { DEFECT_SEVERITY, STREAM } from "lib/labels";

export default function DefectCard({ defect }) {
	return (
		<Link
			to="/defects/$defectId"
			params={{ defectId: defect.id }}
			className="jira-card block p-3"
		>
			<p className="text-[14px] leading-snug text-[var(--ds-text)]">
				{defect.title}
			</p>
			<p className="mt-1 truncate text-[12px] text-[var(--ds-text-subtle)]">
				{defect.project_name || "Без проекта"} ·{" "}
				{STREAM[defect.stream]?.label || "Общий"}
			</p>
			<div className="mt-3 flex items-center gap-2">
				<span
					title="Дефект"
					className="grid h-4 w-4 shrink-0 place-items-center rounded-[3px] bg-[#c9372c] text-white"
				>
					<Bug className="h-2.5 w-2.5" strokeWidth={2.4} />
				</span>
				<span className="num text-[12px] text-[var(--ds-text-subtle)]">
					{defect.issue_key ||
						`BUG-${defect.id?.slice(0, 4).toUpperCase()}`}
				</span>
				<span className="ml-auto flex items-center gap-1.5">
					<StatusChip map={DEFECT_SEVERITY} value={defect.severity} />
					<Avatar name={defect.assignee_name} size={22} />
				</span>
			</div>
		</Link>
	);
}