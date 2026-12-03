import { Link } from "lib/navigation";
import { releaseChecks } from "lib/release-checks";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";
import StatusChip from "components/common/StatusChip";
import ActionButton from "components/common/ActionButton";
import { RELEASE_STATUS } from "lib/labels";
import { formatDate } from "lib/format";
import { Check, Clock, RefreshCw, Rocket } from "components/ui/icons";
import { X } from "components/ui/icons";

const CHECK_ICON = { passed: Check, failed: X, pending: Clock };
const CHECK_STYLE = {
	passed: "status-success-text",
	failed: "status-danger-text",
	pending: "text-muted-foreground",
};

export default function ReleaseCard({ release, onRecompute, onDeploy, busy }) {
	const { user } = useAuth();
	const checks = releaseChecks(release);
	const failed = checks.filter((check) => check.status === "failed").length;
	const allPassed = checks.length > 0 && failed === 0;
	const deployed = release.status === "deployed";

	return (
		<article className="panel p-4">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<Link
					to="/releases/$releaseId"
					params={{ releaseId: release.id }}
					className="block min-w-0 transition hover:opacity-80"
				>
					<div className="flex items-center gap-2">
						<span className="num rounded border border-border px-1.5 py-0.5 text-[10.5px] font-medium">
							{release.version}
						</span>
						<StatusChip
							map={RELEASE_STATUS}
							value={release.status}
						/>
					</div>
					<h3 className="mt-1.5 text-[14px] font-semibold">
						{release.name || "Без названия"}
					</h3>
					<p className="text-[11px] text-muted-foreground">
						{release.project_name} · цель{" "}
						{formatDate(release.target_date)}
						{release.deployed_at
							? ` · выкачен ${formatDate(release.deployed_at)}`
							: ""}
					</p>
				</Link>

				<div className="flex items-center gap-3">
					<div className="text-right">
						<p className="num text-[20px] font-semibold leading-none">
							{release.readiness ?? 0}%
						</p>
						<p className="text-[10px] text-muted-foreground">
							готовность
						</p>
					</div>
				</div>
			</div>

			<div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
				<div
					className={
						failed > 0
							? "h-full rounded-full status-danger"
							: "h-full rounded-full status-success"
					}
					style={{
						width: `${Math.min(release.readiness ?? 0, 100)}%`,
					}}
				/>
			</div>

			<div className="mt-3 space-y-1.5">
				{checks.map((check, index) => {
					const Icon = CHECK_ICON[check.status] || Clock;
					return (
						<div
							key={`${check.label}-${index}`}
							className="flex items-start gap-2"
						>
							<Icon
								className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${CHECK_STYLE[check.status] || CHECK_STYLE.pending}`}
							/>
							<div className="min-w-0">
								<p className="text-[11.5px] font-medium leading-snug">
									{check.label}
								</p>
								<p className="text-[10.5px] leading-snug text-muted-foreground">
									{check.detail}
								</p>
							</div>
						</div>
					);
				})}
				{checks.length === 0 && (
					<p className="text-[11px] text-muted-foreground">
						Проверки ещё не рассчитаны - запустите Quality Gate.
					</p>
				)}
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-2">
				<ActionButton
					variant="outline"
					size="sm"
					onClick={() => onRecompute(release)}
					disabled={busy}
				>
					<RefreshCw className="h-3 w-3" />
					Проверить Quality Gate
				</ActionButton>
				<ActionButton
					size="sm"
					onClick={() => onDeploy(release)}
					disabled={
						busy ||
						deployed ||
						!allPassed ||
						!hasPermission(user, "deploy_production")
					}
					title={
						allPassed
							? "Выкатить релиз в Production"
							: "Выкат заблокирован Quality Gate"
					}
				>
					<Rocket className="h-3 w-3" />
					{deployed ? "В Production" : "Выкатить в Production"}
				</ActionButton>
				{release.notes && (
					<p className="w-full text-[10.5px] text-muted-foreground">
						{release.notes}
					</p>
				)}
			</div>
		</article>
	);
}