import { useState } from "react";
import { defineRoute as createFileRoute } from "lib/navigation";
import { Bug, ListChecks } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import {
	Field,
	SelectInput,
	TextArea,
	TextInput,
} from "components/common/FormFields";
import { useCollection } from "hooks/useCollection";
import { createRecord } from "lib/records";
import {
	DEFECT_SEVERITY,
	PRIORITY,
	STREAM,
	TASK_STATUS,
	options,
} from "lib/labels";

export const Route = createFileRoute("/_authed/tasks/forms")({
	head: () => ({ meta: [{ title: "Формы - GoDevFlow" }] }),
	component: FormsPage,
});

const TASK_EMPTY = {
	title: "",
	description: "",
	project_id: "",
	assignee_name: "",
	status: "todo",
	priority: "medium",
	due_date: "",
};

const DEFECT_EMPTY = {
	title: "",
	description: "",
	project_id: "",
	stream: "backend",
	severity: "major",
};

function FormsPage() {
	const { items: projects } = useCollection("Project", { sort: "name" });
	const { items: members } = useCollection("TeamMember", { sort: "name" });
	const [task, setTask] = useState(TASK_EMPTY);
	const [defect, setDefect] = useState(DEFECT_EMPTY);
	const [busy, setBusy] = useState("");
	const [done, setDone] = useState("");

	const projectOptions = [
		{ value: "", label: "Выберите проект" },
		...projects.map((project) => ({
			value: project.id,
			label: project.name,
		})),
	];

	const submitTask = async (event) => {
		event.preventDefault();
		if (!task.title.trim()) return;
		setBusy("task");
		try {
			const project = projects.find(
				(item) => item.id === task.project_id,
			);
			await createRecord("Task", {
				...task,
				project_name: project?.name || "",
			});
			setTask(TASK_EMPTY);
			setDone("Задача создана и уже на доске.");
		} finally {
			setBusy("");
		}
	};

	const submitDefect = async (event) => {
		event.preventDefault();
		if (!defect.title.trim()) return;
		setBusy("defect");
		try {
			const project = projects.find(
				(item) => item.id === defect.project_id,
			);
			await createRecord("Defect", {
				...defect,
				project_name: project?.name || "",
				status: "open",
			});
			setDefect(DEFECT_EMPTY);
			setDone("Дефект зарегистрирован.");
		} finally {
			setBusy("");
		}
	};

	return (
		<div className="space-y-4">
			{done && (
				<div className="rounded-xl border border-emerald-600/20 bg-emerald-600/[0.07] px-3 py-2 text-[11.5px] text-emerald-800">
					{done}
				</div>
			)}

			<div className="grid gap-3 lg:grid-cols-2">
				<section className="panel p-4">
					<h3 className="flex items-center gap-1.5 text-[13px] font-semibold">
						<ListChecks
							className="h-3.5 w-3.5 text-muted-foreground"
							strokeWidth={1.9}
						/>
						Форма задачи
					</h3>
					<form onSubmit={submitTask} className="mt-3 space-y-3">
						<Field label="Название">
							<TextInput
								value={task.title}
								onChange={(event) =>
									setTask({
										...task,
										title: event.target.value,
									})
								}
								placeholder="Что нужно сделать"
								required
							/>
						</Field>
						<div className="grid gap-3 sm:grid-cols-2">
							<Field label="Проект">
								<SelectInput
									value={task.project_id}
									onChange={(event) =>
										setTask({
											...task,
											project_id: event.target.value,
										})
									}
									options={projectOptions}
								/>
							</Field>
							<Field label="Исполнитель">
								<SelectInput
									value={task.assignee_name}
									onChange={(event) =>
										setTask({
											...task,
											assignee_name: event.target.value,
										})
									}
									options={[
										{ value: "", label: "Не назначен" },
										...members.map((m) => ({
											value: m.name,
											label: m.name,
										})),
									]}
								/>
							</Field>
							<Field label="Статус">
								<SelectInput
									value={task.status}
									onChange={(event) =>
										setTask({
											...task,
											status: event.target.value,
										})
									}
									options={options(TASK_STATUS)}
								/>
							</Field>
							<Field label="Приоритет">
								<SelectInput
									value={task.priority}
									onChange={(event) =>
										setTask({
											...task,
											priority: event.target.value,
										})
									}
									options={options(PRIORITY)}
								/>
							</Field>
						</div>
						<Field label="Срок">
							<TextInput
								type="date"
								value={task.due_date}
								onChange={(event) =>
									setTask({
										...task,
										due_date: event.target.value,
									})
								}
							/>
						</Field>
						<Field label="Описание">
							<TextArea
								value={task.description}
								onChange={(event) =>
									setTask({
										...task,
										description: event.target.value,
									})
								}
								placeholder="Контекст, критерии готовности"
							/>
						</Field>
						<div className="flex justify-end">
							<ActionButton
								type="submit"
								disabled={busy === "task" || !task.title.trim()}
							>
								Создать задачу
							</ActionButton>
						</div>
					</form>
				</section>

				<section className="panel p-4">
					<h3 className="flex items-center gap-1.5 text-[13px] font-semibold">
						<Bug
							className="h-3.5 w-3.5 text-muted-foreground"
							strokeWidth={1.9}
						/>
						Форма дефекта
					</h3>
					<form onSubmit={submitDefect} className="mt-3 space-y-3">
						<Field label="Название">
							<TextInput
								value={defect.title}
								onChange={(event) =>
									setDefect({
										...defect,
										title: event.target.value,
									})
								}
								placeholder="Что сломалось"
								required
							/>
						</Field>
						<div className="grid gap-3 sm:grid-cols-2">
							<Field label="Проект">
								<SelectInput
									value={defect.project_id}
									onChange={(event) =>
										setDefect({
											...defect,
											project_id: event.target.value,
										})
									}
									options={projectOptions}
								/>
							</Field>
							<Field label="Направление">
								<SelectInput
									value={defect.stream}
									onChange={(event) =>
										setDefect({
											...defect,
											stream: event.target.value,
										})
									}
									options={options(STREAM)}
								/>
							</Field>
							<Field label="Критичность">
								<SelectInput
									value={defect.severity}
									onChange={(event) =>
										setDefect({
											...defect,
											severity: event.target.value,
										})
									}
									options={options(DEFECT_SEVERITY)}
								/>
							</Field>
						</div>
						<Field label="Описание">
							<TextArea
								value={defect.description}
								onChange={(event) =>
									setDefect({
										...defect,
										description: event.target.value,
									})
								}
								placeholder="Шаги воспроизведения и ожидаемое поведение"
							/>
						</Field>
						<div className="flex justify-end">
							<ActionButton
								type="submit"
								disabled={
									busy === "defect" || !defect.title.trim()
								}
							>
								Зарегистрировать дефект
							</ActionButton>
						</div>
					</form>
				</section>
			</div>
		</div>
	);
}