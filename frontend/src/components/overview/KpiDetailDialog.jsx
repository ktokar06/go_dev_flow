import { Link } from "lib/navigation";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import StatusChip from "components/common/StatusChip";
import ProgressBar from "components/common/ProgressBar";
import MemberAvatar from "components/team/MemberAvatar";
import {
	DEFECT_SEVERITY,
	DEFECT_STATUS,
	MEMBER_STATE,
	RELEASE_STATUS,
	TASK_STATUS,
} from "lib/labels";
import { formatDate } from "lib/format";
import { cn } from "lib/utils";

const TITLES = {
	readiness: {
		title: "Готовность релиза",
		hint: "Релиз, Quality Gate и путь до Production.",
	},
	tasks: {
		title: "Задачи в работе",
		hint: "Что прямо сейчас в разработке, на ревью и в тестировании.",
	},
	defects: {
		title: "Открытые дефекты",
		hint: "Все незакрытые дефекты с критичностью и исполнителем.",
	},
	load: {
		title: "Загрузка команды",
		hint: "Загруженность, состояние и трудности сотрудников.",
	},
};

const GATE = {
	passed: { label: "Пройдено", className: "chip-ok" },
	failed: { label: "Провалено", className: "chip-risk" },
	pending: { label: "Ожидает", className: "chip-idle" },
};

function Empty({ text }) {
	return (
		<p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-[11.5px] text-muted-foreground">
			{text}
		</p>
	);
}

export default function KpiDetailDialog({
	metric,
	onOpenChange,
	release,
	checks = [],
	tasks = [],
	defects = [],
	members = [],
}) {
	const meta = TITLES[metric] || TITLES.tasks;

	return (
		<Dialog open={Boolean(metric)} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[660px]">
				<DialogHeader>
					<DialogTitle className="pr-6 text-left text-[17px]">
						{meta.title}
					</DialogTitle>
					<DialogDescription className="text-left text-[11.5px]">
						{meta.hint}
					</DialogDescription>
				</DialogHeader>

				{metric === "readiness" &&
					(release ? (
						<div className="space-y-3">
							<div className="rounded-xl border border-border/70 p-3">
								<div className="flex flex-wrap items-start justify-between gap-2">
									<div className="min-w-0">
										<p className="eyebrow">
											{release.project_name || "Проект"}
										</p>
										<p className="mt-1 text-[13px] font-semibold">
											{release.name || "Релиз"} ·{" "}
											{release.version}
										</p>
									</div>
									<StatusChip
										map={RELEASE_STATUS}
										value={release.status}
									/>
								</div>
								<ProgressBar
									className="mt-3"
									value={release.readiness ?? 0}
									tone={
										(release.readiness ?? 0) >= 100
											? "ok"
											: "warn"
									}
									label="Готовность"
									hint={`${release.readiness ?? 0}%`}
								/>
								<p className="mt-1.5 text-[10.5px] text-muted-foreground">
									Цель: {formatDate(release.target_date)} ·
									среда {release.environment || "production"}
								</p>
								<Link
									to="/releases/$releaseId"
									params={{ releaseId: release.id }}
									className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-medium transition hover:border-foreground/25"
								>
									Открыть релиз
								</Link>
							</div>

							<div>
								<p className="eyebrow">Проверки Quality Gate</p>
								{checks.length === 0 ? (
									<div className="mt-1.5">
										<Empty text="Проверки для релиза не заданы." />
									</div>
								) : (
									<ul className="mt-1.5 space-y-1">
										{checks.map((check, index) => {
											const gate =
												GATE[check.status] ||
												GATE.pending;
											return (
												<li
													key={`${check.label}-${index}`}
													className="flex items-start justify-between gap-2 rounded-lg border border-border/70 px-2.5 py-1.5"
												>
													<div className="min-w-0">
														<p className="text-[11.5px] font-medium">
															{check.label}
														</p>
														{check.detail && (
															<p className="text-[10px] text-muted-foreground">
																{check.detail}
															</p>
														)}
													</div>
													<span
														className={cn(
															gate.className,
															"shrink-0 px-1.5 py-0.5 text-[9.5px]",
														)}
													>
														{gate.label}
													</span>
												</li>
											);
										})}
									</ul>
								)}
							</div>
						</div>
					) : (
						<Empty text="Активных релизов нет." />
					))}

				{metric === "tasks" &&
					(tasks.length === 0 ? (
						<Empty text="В работе нет задач." />
					) : (
						<ul className="space-y-1">
							{tasks.map((task) => (
								<li key={task.id}>
									<Link
										to="/tasks/$taskId"
										params={{ taskId: task.id }}
										className="flex items-center gap-2 rounded-lg border border-border/70 px-2.5 py-1.5 transition hover:border-foreground/25"
									>
										<span className="min-w-0 flex-1">
											<span className="block truncate text-[11.5px] font-medium">
												{task.title}
											</span>
											<span className="block truncate text-[10px] text-muted-foreground">
												{task.project_name ||
													"без проекта"}{" "}
												·{" "}
												{task.assignee_name ||
													"не назначена"}
												{task.due_date
													? ` · до ${formatDate(task.due_date)}`
													: ""}
											</span>
										</span>
										<StatusChip
											map={TASK_STATUS}
											value={task.status}
											className="shrink-0 px-1.5 py-0.5 text-[9px]"
										/>
									</Link>
								</li>
							))}
						</ul>
					))}

				{metric === "defects" &&
					(defects.length === 0 ? (
						<Empty text="Открытых дефектов нет." />
					) : (
						<ul className="space-y-1">
							{defects.map((defect) => (
								<li key={defect.id}>
									<Link
										to="/defects/$defectId"
										params={{ defectId: defect.id }}
										className="flex items-center gap-2 rounded-lg border border-border/70 px-2.5 py-1.5 transition hover:border-foreground/25"
									>
										<span className="min-w-0 flex-1">
											<span className="block truncate text-[11.5px] font-medium">
												{defect.title}
											</span>
											<span className="block truncate text-[10px] text-muted-foreground">
												{defect.project_name ||
													"без проекта"}{" "}
												·{" "}
												{defect.assignee_name ||
													"не назначен"}
											</span>
										</span>
										<StatusChip
											map={DEFECT_SEVERITY}
											value={defect.severity}
											className="shrink-0 px-1.5 py-0.5 text-[9px]"
										/>
										<StatusChip
											map={DEFECT_STATUS}
											value={defect.status}
											className="hidden shrink-0 px-1.5 py-0.5 text-[9px] sm:inline-flex"
										/>
									</Link>
								</li>
							))}
						</ul>
					))}

				{metric === "load" &&
					(members.length === 0 ? (
						<Empty text="В команде пока никого нет." />
					) : (
						<ul className="space-y-1.5">
							{members.map((member) => (
								<li
									key={member.id}
									className="rounded-lg border border-border/70 px-2.5 py-2"
								>
									<div className="flex items-center gap-2">
										<MemberAvatar
											member={member}
											size="sm"
										/>
										<Link
											to="/team/$memberId"
											params={{ memberId: member.id }}
											className="min-w-0 flex-1 truncate text-[11.5px] font-medium transition hover:text-accent"
										>
											{member.name}
										</Link>
										<span
											className={cn(
												"num shrink-0 text-[11px]",
												(member.load ?? 0) > 100 &&
													"status-danger-text",
											)}
										>
											{member.load ?? 0}%
										</span>
										<StatusChip
											map={MEMBER_STATE}
											value={member.state}
											className="hidden shrink-0 px-1.5 py-0.5 text-[9px] sm:inline-flex"
										/>
									</div>
									<div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
										<div
											className={cn(
												"h-full rounded-full",
												(member.load ?? 0) > 100
													? "status-danger"
													: (member.load ?? 0) >= 85
														? "status-warning"
														: "status-success",
											)}
											style={{
												width: `${Math.min(member.load ?? 0, 100)}%`,
											}}
										/>
									</div>
									{member.note && (
										<p className="status-warning-text mt-1 text-[10px]">
											{member.note}
										</p>
									)}
								</li>
							))}
						</ul>
					))}
			</DialogContent>
		</Dialog>
	);
}