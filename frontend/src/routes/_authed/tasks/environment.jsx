import {
	Link,
	defineRoute as createFileRoute,
	useNavigate,
} from "lib/navigation";
import { Cpu, Plus } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import ScopeFilters from "components/board/ScopeFilters";
import { useCollection } from "hooks/useCollection";
import { useTaskScope } from "hooks/useTaskScope";
import { RUN_STATUS } from "lib/labels";
import { formatDate } from "lib/format";

export const Route = createFileRoute("/_authed/tasks/environment")({
	head: () => ({ meta: [{ title: "Среда разработки - GoDevFlow" }] }),
	component: EnvironmentPage,
});

const ENVIRONMENTS = [
	{ key: "dev", label: "Development", hint: "Локальные и веточные стенды" },
	{ key: "staging", label: "Staging", hint: "Сборка под тестирование" },
	{ key: "preprod", label: "Pre-production", hint: "Финальная приёмка" },
	{ key: "production", label: "Production", hint: "Боевое окружение" },
];

function EnvironmentPage() {
	const goCreate = useNavigate();
	const {
		projects,
		members,
		visible,
		loading,
		projectId,
		setProjectId,
		assignee,
		setAssignee,
	} = useTaskScope();
	const { items: runs } = useCollection("TestRun", { sort: "-started_at" });

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<ScopeFilters
					projects={projects}
					members={members}
					projectId={projectId}
					onProject={setProjectId}
					assignee={assignee}
					onAssignee={setAssignee}
				>
					<span className="chip-idle">
						Задач в контуре: {visible.length}
					</span>
				</ScopeFilters>
				<ActionButton onClick={() => goCreate({ to: "/tasks/new" })}>
					<Plus className="h-3.5 w-3.5" />
					Новая задача
				</ActionButton>
			</div>

			{loading ? (
				<div className="grid gap-3 sm:grid-cols-2">
					{ENVIRONMENTS.map((env) => (
						<div
							key={env.key}
							className="h-44 animate-pulse rounded-2xl bg-muted/60"
						/>
					))}
				</div>
			) : (
				<div className="grid gap-3 sm:grid-cols-2">
					{ENVIRONMENTS.map((env) => {
						const envRuns = runs.filter(
							(run) => run.environment === env.key,
						);
						const lastRun = envRuns[0];
						const percent = lastRun?.total
							? Math.round(
									((lastRun.passed || 0) / lastRun.total) *
										100,
								)
							: 0;

						return (
							<section key={env.key} className="panel p-4">
								<div className="flex items-start justify-between gap-2">
									<div className="min-w-0">
										<h3 className="flex items-center gap-1.5 text-[13px] font-semibold">
											<Cpu
												className="h-3.5 w-3.5 text-muted-foreground"
												strokeWidth={1.9}
											/>
											{env.label}
										</h3>
										<p className="mt-0.5 text-[10.5px] text-muted-foreground">
											{env.hint}
										</p>
									</div>
									{lastRun ? (
										<StatusChip
											map={RUN_STATUS}
											value={lastRun.status}
										/>
									) : (
										<span className="chip-idle">
											нет сборок
										</span>
									)}
								</div>

								<div className="mt-3 rounded-xl border border-border/70 px-3 py-2">
									{lastRun ? (
										<>
											<p className="truncate text-[11.5px] font-medium">
												{lastRun.name}
											</p>
											<p className="num text-[10px] text-muted-foreground">
												{lastRun.build || "без сборки"}{" "}
												·{" "}
												{formatDate(
													lastRun.started_at,
													"d MMM, HH:mm",
												)}
											</p>
											<div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
												<div
													className={
														lastRun.failed
															? "h-full rounded-full status-danger"
															: "h-full rounded-full status-success"
													}
													style={{
														width: `${percent}%`,
													}}
												/>
											</div>
											<p className="num mt-1 text-[10px] text-muted-foreground">
												{lastRun.passed || 0}/
												{lastRun.total || 0} проверок ·
												прогонов: {envRuns.length}
											</p>
										</>
									) : (
										<p className="text-[11px] text-muted-foreground">
											Прогонов на этом окружении ещё не
											было.
										</p>
									)}
								</div>

								<div className="mt-2.5 flex flex-wrap items-center gap-1.5">
									<Link
										to="/testing"
										className="rounded-md border border-border bg-card px-2 py-1 text-[10.5px] font-medium text-muted-foreground transition hover:text-foreground"
									>
										Прогоны
									</Link>
									<Link
										to="/defects"
										className="rounded-md border border-border bg-card px-2 py-1 text-[10.5px] font-medium text-muted-foreground transition hover:text-foreground"
									>
										Дефекты
									</Link>
								</div>
							</section>
						);
					})}
				</div>
			)}

			{!loading && visible.length === 0 && (
				<EmptyState
					icon={Cpu}
					title="Задач в контуре нет"
					hint="Выберите другой проект или создайте задачу."
				/>
			)}
		</div>
	);
}