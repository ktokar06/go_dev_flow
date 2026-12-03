import { useEffect, useState } from "react";
import {
	Field,
	SelectInput,
	TextArea,
	TextInput,
} from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { createRecord } from "lib/records";
import { RELEASE_STATUS, options } from "lib/labels";

const EMPTY = {
	version: "",
	name: "",
	project_id: "",
	status: "planning",
	target_date: "",
	notes: "",
};

export default function ReleaseDialog({
	open,
	onOpenChange,
	projects = [],
	onCreated,
}) {
	const [form, setForm] = useState(EMPTY);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => {
		if (open && !form.project_id && projects.length) {
			setForm((prev) => ({ ...prev, project_id: projects[0].id }));
		}
	}, [open, projects, form.project_id]);

	const set = (key) => (event) =>
		setForm({ ...form, [key]: event.target.value });

	const submit = async (event) => {
		event.preventDefault();
		if (busy || !form.version.trim()) return;
		setError("");
		setBusy(true);
		try {
			const project = projects.find(
				(item) => item.id === form.project_id,
			);
			await createRecord("Release", {
				...form,
				project_name: project?.name || "",
				readiness: 0,
				environment: "production",
				gate_checks: [],
			});
			setForm(EMPTY);
			await onCreated();
		} catch (reason) {
			setError(reason.message || "Не удалось создать релиз");
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="panel">
			<form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
				<Field label="Версия">
					<TextInput
						value={form.version}
						onChange={set("version")}
						placeholder="2.5.0"
						required
					/>
				</Field>
				<Field label="Проект">
					<SelectInput
						value={form.project_id}
						onChange={set("project_id")}
						options={projects.map((project) => ({
							value: project.id,
							label: project.name,
						}))}
					/>
				</Field>
				<div className="sm:col-span-2">
					<Field label="Название релиза">
						<TextInput
							value={form.name}
							onChange={set("name")}
							placeholder="Онлайн-платежи и авторизация"
						/>
					</Field>
				</div>
				<Field label="Статус">
					<SelectInput
						value={form.status}
						onChange={set("status")}
						options={options(RELEASE_STATUS)}
					/>
				</Field>
				<Field label="Целевая дата">
					<TextInput
						type="date"
						value={form.target_date}
						onChange={set("target_date")}
					/>
				</Field>
				<div className="sm:col-span-2">
					<Field label="Заметки">
						<TextArea
							value={form.notes}
							onChange={set("notes")}
							placeholder="Что важно знать о релизе"
						/>
					</Field>
				</div>
				{error && (
					<p
						role="alert"
						className="text-sm text-red-600 sm:col-span-2"
					>
						{error}
					</p>
				)}
				<div className="flex justify-end gap-2 sm:col-span-2">
					<ActionButton
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={busy}
					>
						Отмена
					</ActionButton>
					<ActionButton
						type="submit"
						disabled={busy || !form.version.trim()}
					>
						{busy ? "Сохраняем…" : "Создать релиз"}
					</ActionButton>
				</div>
			</form>
		</section>
	);
}