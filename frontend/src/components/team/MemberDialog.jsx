import { useState } from "react";
import { Field, SelectInput, TextInput } from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { createRecord } from "lib/records";
import { MEMBER_STATE, STREAM, options } from "lib/labels";
import { format } from "lib/dates";
import { SENIORITY_OPTIONS } from "lib/seniority";

const EMPTY = {
	name: "",
	email: "",
	role: "Backend",
	stream: "backend",
	specialty: "",
	seniority: "Middle",
	capacity_hours: 8,
	state: "available",
	load: 0,
	progress: 0,
};

export default function MemberDialog({ onOpenChange, onCreated }) {
	const [form, setForm] = useState(EMPTY);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const set = (key) => (event) =>
		setForm({ ...form, [key]: event.target.value });

	const submit = async (event) => {
		event.preventDefault();
		if (busy || !form.name.trim()) return;
		setError("");
		setBusy(true);
		try {
			await createRecord("TeamMember", {
				...form,
				capacity_hours: Number(form.capacity_hours) || 8,
				load: Number(form.load) || 0,
				progress: Number(form.progress) || 0,
				last_checkin: format(new Date(), "HH:mm"),
			});
			setForm(EMPTY);
			await onCreated();
		} catch (reason) {
			setError(reason.message || "Не удалось добавить участника");
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="panel">
			<form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
				<div className="sm:col-span-2">
					<Field label="Имя и фамилия">
						<TextInput
							value={form.name}
							onChange={set("name")}
							placeholder="Имя Фамилия"
							required
						/>
					</Field>
				</div>
				<Field label="Email">
					<TextInput
						type="email"
						value={form.email}
						onChange={set("email")}
						placeholder="anna@company.dev"
					/>
				</Field>
				<Field label="Направление">
					<SelectInput
						value={form.stream}
						onChange={set("stream")}
						options={options(STREAM)}
					/>
				</Field>
				<Field label="Специальность">
					<TextInput
						value={form.specialty}
						onChange={set("specialty")}
						placeholder="React-разработчик"
					/>
				</Field>
				<Field label="Роль">
					<TextInput
						value={form.role}
						onChange={set("role")}
						placeholder="Frontend Lead"
					/>
				</Field>
				<Field label="Уровень">
					<SelectInput
						value={form.seniority}
						onChange={set("seniority")}
						options={SENIORITY_OPTIONS}
					/>
				</Field>
				<Field label="Ёмкость, часов в день">
					<TextInput
						type="number"
						min="1"
						value={form.capacity_hours}
						onChange={set("capacity_hours")}
					/>
				</Field>
				<div className="sm:col-span-2">
					<Field label="Начальное состояние">
						<SelectInput
							value={form.state}
							onChange={set("state")}
							options={options(MEMBER_STATE)}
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
						disabled={busy || !form.name.trim()}
					>
						{busy ? "Сохраняем…" : "Добавить участника"}
					</ActionButton>
				</div>
			</form>
		</section>
	);
}