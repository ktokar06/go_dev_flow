import { useState } from "react";
import { defineRoute as createFileRoute } from "lib/navigation";
import { CalendarRange, Plus, Target } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import { useCollection } from "hooks/useCollection";
import { createRecord, updateRecord } from "lib/records";

export const Route = createFileRoute("/_authed/tasks/sprints")({
	head: () => ({ meta: [{ title: "Спринты - GoDevFlow" }] }),
	component: SprintsPage,
});
function SprintsPage() {
	const { items: sprints, reload } = useCollection("Sprint", {
		sort: "-created_date",
	});
	const { items: tasks } = useCollection("Task");
	const [busy, setBusy] = useState(false);
	const createSprint = async () => {
		setBusy(true);
		try {
			await createRecord("Sprint", {
				name: `Sprint ${sprints.length + 25}`,
				status: "planning",
				goal: "Новая цель команды",
				start_date: new Date().toISOString().slice(0, 10),
				end_date: new Date(Date.now() + 12096e5)
					.toISOString()
					.slice(0, 10),
			});
			await reload();
		} finally {
			setBusy(false);
		}
	};
	const activate = async (sprint) => {
		await updateRecord("Sprint", sprint.id, { status: "active" });
		await reload();
	};
	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<div>
					<h2 className="text-[15px] font-semibold">Спринты</h2>
					<p className="mt-0.5 text-[11px] text-muted-foreground">
						Планируйте работу по коротким итерациям.
					</p>
				</div>
				<ActionButton onClick={createSprint} disabled={busy}>
					<Plus className="h-3.5 w-3.5" /> Создать спринт
				</ActionButton>
			</div>
			<div className="grid gap-3 lg:grid-cols-2">
				{sprints.map((sprint) => {
					const count = tasks.filter(
						(task) => task.sprint === sprint.name,
					).length;
					return (
						<section key={sprint.id} className="panel p-4">
							<div className="flex items-start justify-between gap-2">
								<div>
									<span
										className={
											sprint.status === "active"
												? "chip-ok"
												: "chip-idle"
										}
									>
										{sprint.status === "active"
											? "Активный"
											: "Планирование"}
									</span>
									<h3 className="mt-2 text-[14px] font-semibold">
										{sprint.name}
									</h3>
								</div>
								<Target className="h-4 w-4 text-muted-foreground" />
							</div>
							<p className="mt-2 text-[11.5px] text-muted-foreground">
								{sprint.goal}
							</p>
							<div className="mt-4 flex flex-wrap gap-3 text-[10.5px] text-muted-foreground">
								<span>
									<CalendarRange className="mr-1 inline h-3 w-3" />
									{sprint.start_date} - {sprint.end_date}
								</span>
								<span>{count} задач</span>
							</div>
							{sprint.status !== "active" && (
								<ActionButton
									variant="outline"
									size="sm"
									className="mt-4"
									onClick={() => activate(sprint)}
								>
									Запустить спринт
								</ActionButton>
							)}
						</section>
					);
				})}
			</div>
		</div>
	);
}