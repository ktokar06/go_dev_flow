import { useEffect, useState } from "react";
import {
	Field,
	SelectInput,
	TextArea,
	TextInput,
} from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { createRecord } from "lib/records";
import { MEETING_TYPE, options } from "lib/labels";
import { format } from "lib/dates";

export default function MeetingDialog({
	open,
	onOpenChange,
	projects = [],
	defaultDate,
	onCreated,
}) {
	const [form, setForm] = useState({
		title: "",
		type: "sync",
		date: "",
		start_time: "10:00",
		duration: 30,
		participants: "",
		link: "",
		project_id: "",
		notes: "",
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => {
		if (open) {
			setForm((prev) => ({
				...prev,
				date:
					typeof defaultDate === "string"
						? defaultDate
						: defaultDate
							? format(defaultDate, "yyyy-MM-dd")
							: prev.date,
			}));
		}
	}, [open, defaultDate]);

	const set = (key) => (event) =>
		setForm({ ...form, [key]: event.target.value });

	const submit = async (event) => {
		event.preventDefault();
		if (busy || !form.title.trim() || !form.date) return;
		setError("");
		setBusy(true);
		try {
			const project = projects.find(
				(item) => item.id === form.project_id,
			);
			await createRecord("Meeting", {
				...form,
				duration: Number(form.duration) || 30,
				project_name: project?.name || "",
				participants: form.participants
					.split(",")
					.map((name) => name.trim())
					.filter(Boolean),
			});
			setForm({
				...form,
				title: "",
				notes: "",
				participants: "",
				link: "",
			});
			await onCreated();
		} catch (reason) {
			setError(reason.message || "Не удалось создать встречу");
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="panel">
			<form
				onSubmit={submit}
				className="grid gap-x-4 gap-y-5 sm:grid-cols-2"
			>
				<div className="sm:col-span-2">
					<Field
						label="Тема"
						hint="Участники увидят её в календаре и уведомлении."
					>
						<TextInput
							value={form.title}
							onChange={set("title")}
							placeholder="Синк команды платежей"
							required
						/>
					</Field>
				</div>
				<Field label="Тип">
					<SelectInput
						value={form.type}
						onChange={set("type")}
						options={options(MEETING_TYPE)}
					/>
				</Field>
				<Field label="Проект">
					<SelectInput
						value={form.project_id}
						onChange={set("project_id")}
						options={[
							{ value: "", label: "Без проекта" },
							...projects.map((p) => ({
								value: p.id,
								label: p.name,
							})),
						]}
					/>
				</Field>
				<Field
					label="Дата"
					hint="Встреча отметится точкой в календаре."
				>
					<TextInput
						type="date"
						value={form.date}
						onChange={set("date")}
						required
					/>
				</Field>
				<Field label="Начало" hint="Местное время, 24-часовой формат.">
					<TextInput
						type="time"
						value={form.start_time}
						onChange={set("start_time")}
					/>
				</Field>
				<Field label="Длительность, минут" hint="Шаг 5 минут.">
					<TextInput
						type="number"
						min="5"
						step="5"
						value={form.duration}
						onChange={set("duration")}
					/>
				</Field>
				<Field
					label="Ссылка"
					hint="Zoom, Meet или Телемост - для онлайн-встречи."
				>
					<TextInput
						value={form.link}
						onChange={set("link")}
						placeholder="https://meet.company.dev/…"
					/>
				</Field>
				<div className="sm:col-span-2">
					<Field label="Участники" hint="Имена через запятую">
						<TextInput
							value={form.participants}
							onChange={set("participants")}
							placeholder="Имена через запятую"
						/>
					</Field>
				</div>
				<div className="sm:col-span-2">
					<Field label="Заметки">
						<TextArea
							value={form.notes}
							onChange={set("notes")}
							placeholder="Повестка и ожидаемые решения"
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
						disabled={busy || !form.title.trim()}
					>
						{busy ? "Сохраняем…" : "Создать встречу"}
					</ActionButton>
				</div>
			</form>
		</section>
	);
}