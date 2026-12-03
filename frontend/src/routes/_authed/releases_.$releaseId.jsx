import { useState } from "react";
import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { Check, Clock, RefreshCw, Rocket } from "components/ui/icons";
import { ArrowLeft, X } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import StatusChip from "components/common/StatusChip";
import EmptyState from "components/common/EmptyState";
import ProgressBar from "components/common/ProgressBar";
import ActivityPanel from "components/workitem/ActivityPanel";
import MetaPanel from "components/workitem/MetaPanel";
import { useCollection } from "hooks/useCollection";
import { patchRecord } from "lib/activity";
import { RELEASE_STATUS } from "lib/labels";
import { formatDate } from "lib/format";
import { releaseAction } from "api/releases";
import ReleaseOperations from "components/releases/ReleaseOperations";
import { releaseChecks } from "lib/release-checks";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";
import { toast } from "lib/toast";
import { progressTone } from "lib/progress";
import { useFeatureAvailability } from "hooks/useFeatureAvailability";

export const Route = createFileRoute("/_authed/releases_/$releaseId")({
	head: () => ({ meta: [{ title: "Релиз - GoDevFlow" }] }),
	component: ReleaseDetailPage,
});

const CHECK_ICON = { passed: Check, failed: X, pending: Clock };
const CHECK_STYLE = {
	passed: "status-success-text",
	failed: "status-danger-text",
	pending: "text-muted-foreground",
};

function ReleaseDetailPage() {
	const { user } = useAuth();
	const delivery = useFeatureAvailability("release_delivery");
	const { releaseId } = Route.useParams();
	const {
		items: releases,
		loading,
		reload,
	} = useCollection("Release", { id: releaseId });
	const { items: members } = useCollection("TeamMember", { sort: "name" });
	const [busy, setBusy] = useState(false);

	const release = releases.find((item) => item.id === releaseId);

	if (loading)
		return <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />;

	if (!release) {
		return (
			<div className="space-y-4">
				<Link
					to="/releases"
					className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
				>
					<ArrowLeft className="h-3.5 w-3.5" /> К релизам
				</Link>
				<EmptyState
					title="Релиз не найден"
					hint="Возможно, он был удалён или ссылка устарела."
				/>
			</div>
		);
	}

	const checks = releaseChecks(release);
	const failed = checks.filter((check) => check.status === "failed").length;
	const allPassed =
		checks.length > 0 && checks.every((check) => check.status === "passed");
	const deployed = release.status === "deployed";

	const recompute = async () => {
		setBusy(true);
		try {
			await releaseAction(release.id, "quality-gate");
			await reload();
		} catch (error) {
			toast.error(error.data?.reasons?.join("; ") || error.message);
		} finally {
			setBusy(false);
		}
	};

	const deploy = async () => {
		setBusy(true);
		try {
			await releaseAction(release.id, "deploy");
			await reload();
		} catch (error) {
			toast.error(error.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-5">
			<Link
				to="/releases"
				className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground transition hover:text-foreground"
			>
				<ArrowLeft className="h-3.5 w-3.5" /> К релизам
			</Link>

			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<p className="eyebrow">
						{release.version} · {release.project_name || "Проект"} ·
						#{release.id.slice(0, 8)}
					</p>
					<h1 className="mt-1 text-[20px] font-semibold leading-tight tracking-tight">
						{release.name || "Без названия"}
					</h1>
					<div className="mt-2 flex flex-wrap items-center gap-1.5">
						<StatusChip
							map={RELEASE_STATUS}
							value={release.status}
						/>
						{release.environment && (
							<span className="chip-idle">
								{release.environment}
							</span>
						)}
						{release.owner_name && (
							<span className="chip-idle">
								Владелец: {release.owner_name}
							</span>
						)}
					</div>
				</div>
			</div>

			<div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
				<div className="space-y-3">
					<section className="panel p-4">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h3 className="text-[13px] font-semibold">
								Готовность релиза
							</h3>
							<span className="num text-[19px] font-semibold leading-none">
								{release.readiness ?? 0}%
							</span>
						</div>
						<ProgressBar
							className="mt-3"
							value={release.readiness ?? 0}
							tone={progressTone(
								release.readiness ?? 0,
								failed > 0,
							)}
							label="Quality Gate"
							hint={`${checks.length - failed}/${checks.length} проверок`}
						/>
						<p className="mt-2 text-[11px] text-muted-foreground">
							Окружение: {release.environment || "-"} · цель{" "}
							{formatDate(release.target_date)}
							{release.deployed_at
								? ` · выкачен ${formatDate(release.deployed_at, "d MMM yyyy, HH:mm")}`
								: ""}
						</p>
						<div className="mt-3 flex flex-wrap items-center gap-2">
							<ActionButton
								variant="outline"
								size="sm"
								onClick={recompute}
								disabled={
									busy ||
									!delivery.available ||
									!hasPermission(user, "run_quality_gate")
								}
							>
								<RefreshCw className="h-3 w-3" />
								Проверить Quality Gate
							</ActionButton>
							<ActionButton
								size="sm"
								onClick={deploy}
								disabled={
									busy ||
									!delivery.available ||
									deployed ||
									!allPassed ||
									!hasPermission(user, "deploy_production")
								}
							>
								<Rocket className="h-3 w-3" />
								{deployed
									? "В Production"
									: "Выкатить в Production"}
							</ActionButton>
						</div>
						{!delivery.available && (
							<p
								role="status"
								className="mt-2 text-sm text-muted-foreground"
							>
								{delivery.reason}
							</p>
						)}
					</section>

					<section className="panel p-4">
						<h3 className="text-[13px] font-semibold">
							Проверки Quality Gate
						</h3>
						<div className="mt-3 space-y-2">
							{checks.length === 0 && (
								<p className="text-[11.5px] text-muted-foreground">
									{delivery.available
										? "Проверки ещё не рассчитаны - запустите Quality Gate."
										: "Результатов Quality Gate пока нет."}
								</p>
							)}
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
						</div>
						{release.notes && (
							<p className="mt-3 border-t border-border/70 pt-3 text-[11.5px] leading-relaxed text-muted-foreground">
								{release.notes}
							</p>
						)}
					</section>

					<section className="panel p-4">
						<h3 className="text-[13px] font-semibold">
							Описание релиза
						</h3>
						<p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed text-foreground/85">
							{release.description ||
								release.notes ||
								"Описание не заполнено."}
						</p>
					</section>

					<ReleaseOperations release={release} onChanged={reload} />

					<ActivityPanel
						entity="Release"
						record={release}
						author={release.owner_name || "Участник команды"}
						onChanged={reload}
					/>
				</div>
				<div className="space-y-3">
					<MetaPanel
						record={release}
						members={members}
						onPatch={(data) =>
							patchRecord(
								"Release",
								release,
								data,
								"Обновлены сведения о релизе",
								release.owner_name || "Участник команды",
							).then(reload)
						}
					/>
					<section className="panel p-4">
						<h3 className="text-[13px] font-semibold">Сводка</h3>
						<div className="mt-2 space-y-2 text-[11px] text-muted-foreground">
							<p>
								Проверок:{" "}
								<span className="num text-foreground">
									{checks.length}
								</span>
							</p>
							<p>
								Пройдено:{" "}
								<span className="num text-foreground">
									{
										checks.filter(
											(check) =>
												check.status === "passed",
										).length
									}
								</span>
							</p>
							<p>
								Ошибок:{" "}
								<span className="num text-foreground">
									{failed}
								</span>
							</p>
							<p>
								Создан:{" "}
								<span className="text-foreground">
									{formatDate(
										release.created_date,
										"d MMM yyyy, HH:mm",
									)}
								</span>
							</p>
						</div>
					</section>
				</div>
			</div>
		</div>
	);
}