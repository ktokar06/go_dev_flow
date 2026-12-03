import { useEffect, useState } from "react";
import { Field, SelectInput, TextInput } from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { createRecord } from "lib/records";
import { RUN_STATUS, options } from "lib/labels";

const EMPTY = {
	name: "",
	project_id: "",
	build: "",
	environment: "staging",
	status: "running",
	total: 0,
	passed: 0,
	failed: 0,
	duration: "",
};

export default function RunDialog({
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
		if (busy || !form.name.trim()) return;
		setError("");
		setBusy(true);
		try {
			await createRecord("TestRun", {
				...form,
				total: Number(form.total) || 0,
				passed: Number(form.passed) || 0,
				failed: Number(form.failed) || 0,
				skipped: Math.max(
					(Number(form.total) || 0) -
						(Number(form.passed) || 0) -
						(Number(form.failed) || 0),
					0,
				),
				started_at: new Date().toISOString(),
			});
			setForm(EMPTY);
			await onCreated();
		} catch (reason) {
			setError(
				reason.data?.error?.fields
					? Object.values(reason.data.error.fields).join(". ")
					: reason.message,
			);
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="panel">
			<form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
				<div className="sm:col-span-2">
					<Field label="Название прогона">
						<TextInput
							value={form.name}
							onChange={set("name")}
							placeholder="Регрессия 2.4.0-rc.4"
							required
						/>
					</Field>
				</div>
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
				<Field label="Сборка">
					<TextInput
						value={form.build}
						onChange={set("build")}
						placeholder="2.4.0-rc.4"
					/>
				</Field>
				<Field label="Окружение">
					<SelectInput
						value={form.environment}
						onChange={set("environment")}
						options={[
							{ value: "dev", label: "dev" },
							{ value: "staging", label: "staging" },
							{ value: "preprod", label: "preprod" },
							{ value: "production", label: "production" },
						]}
					/>
				</Field>
				<Field label="Результат">
					<SelectInput
						value={form.status}
						onChange={set("status")}
						options={options(RUN_STATUS)}
					/>
				</Field>
				<Field label="Всего кейсов">
					<TextInput
						type="number"
						min="0"
						value={form.total}
						onChange={set("total")}
					/>
				</Field>
				<Field label="Пройдено">
					<TextInput
						type="number"
						min="0"
						value={form.passed}
						onChange={set("passed")}
					/>
				</Field>
				<Field label="Провалено">
					<TextInput
						type="number"
						min="0"
						value={form.failed}
						onChange={set("failed")}
					/>
				</Field>
				<Field label="Длительность">
					<TextInput
						value={form.duration}
						onChange={set("duration")}
						placeholder="18 мин 42 с"
					/>
				</Field>
				{error && (
					<p
						role="alert"
						className="text-sm text-destructive sm:col-span-2"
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
						disabled={busy || !form.name.trim()}
					>
						{busy ? "Сохраняем…" : "Сохранить прогон"}
					</ActionButton>
				</div>
			</form>
		</section>
	);
}