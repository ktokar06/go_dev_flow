import { useState } from "react";
import { useCollection } from "hooks/useCollection";
import { updateRecord, createRecord } from "lib/records";
import {
	Field,
	TextInput,
	TextArea,
	SelectInput,
} from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { STATUS_CATEGORY, PRIORITIES } from "components/workitem/IssueBits";

export default function TaskEditor({ task, onSaved }) {
	const [form, setForm] = useState({
		title: task.title,
		description: task.description || "",
		status: task.status || "todo",
		priority: task.priority || "medium",
		assignee_id: task.assignee_id || "",
		sprint_id: task.sprint_id || "",
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const members = useCollection("TeamMember", { sort: "name" });
	const sprints = useCollection("Sprint", {
		filter: { project_id: task.project_id },
		filterKey: task.project_id,
	});
	const set = (key) => (event) =>
		setForm((value) => ({ ...value, [key]: event.target.value }));

	const save = async (event) => {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setError("");

		try {
			await updateRecord("Task", task.id, {
				...form,
				assignee_id: form.assignee_id || null,
				sprint_id: form.sprint_id || null,
			});
			await onSaved();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<form className="panel grid gap-3 sm:grid-cols-2" onSubmit={save}>
			<Field label="Название">
				<TextInput
					required
					value={form.title}
					onChange={set("title")}
				/>
			</Field>
			<Field label="Статус">
				<SelectInput
					value={form.status}
					onChange={set("status")}
					options={Object.entries(STATUS_CATEGORY).map(
						([value, item]) => ({ value, label: item.label }),
					)}
				/>
			</Field>
			<Field label="Приоритет">
				<SelectInput
					value={form.priority}
					onChange={set("priority")}
					options={Object.entries(PRIORITIES).map(
						([value, item]) => ({ value, label: item.label }),
					)}
				/>
			</Field>
			<Field label="Исполнитель">
				<SelectInput
					value={form.assignee_id}
					onChange={set("assignee_id")}
					disabled={members.loading || Boolean(members.error)}
					options={[
						{ value: "", label: "Не назначен" },
						...members.items.map((item) => ({
							value: item.id,
							label: item.name,
						})),
					]}
				/>
			</Field>
			<Field label="Спринт">
				<SelectInput
					value={form.sprint_id}
					onChange={set("sprint_id")}
					disabled={sprints.loading || Boolean(sprints.error)}
					options={[
						{ value: "", label: "Без спринта" },
						...sprints.items
							.filter(
								(item) => item.project_id === task.project_id,
							)
							.map((item) => ({
								value: item.id,
								label: item.name,
							})),
					]}
				/>
			</Field>
			<Field label="Описание" className="sm:col-span-2">
				<TextArea
					value={form.description}
					onChange={set("description")}
				/>
			</Field>
			{(error || members.error || sprints.error) && (
				<p role="alert" className="text-destructive">
					{error || members.error?.message || sprints.error?.message}
				</p>
			)}
			<ActionButton type="submit" disabled={busy}>
				{busy ? "Сохраняем…" : "Сохранить задачу"}
			</ActionButton>
		</form>
	);
}

export function SubtaskForm({ task, onSaved }) {
	const [title, setTitle] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	const save = async (event) => {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setError("");

		try {
			await createRecord("Task", {
				title,
				parent_id: task.id,
				project_id: task.project_id,
				status: "todo",
				stream: task.stream,
			});
			setTitle("");
			await onSaved();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<form className="flex flex-wrap gap-2" onSubmit={save}>
			<TextInput
				aria-label="Название подзадачи"
				required
				value={title}
				onChange={(event) => setTitle(event.target.value)}
			/>
			<ActionButton type="submit" disabled={busy}>
				Добавить подзадачу
			</ActionButton>
			{error && <p role="alert">{error}</p>}
		</form>
	);
}