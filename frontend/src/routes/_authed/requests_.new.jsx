import { useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { toast } from "lib/toast";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import { Field, SelectInput, TextArea, TextInput } from "components/common/FormFields";
import { createRecord } from "lib/records";

export const Route = createFileRoute("/_authed/requests_/new")({
	head: () => ({ meta: [{ title: "Новый запрос — GoDevFlow" }] }),
	component: NewRequest,
});
function NewRequest() {
	const navigate = useNavigate();
	const [form, setForm] = useState({
		type: "access",
		resource: "PostgreSQL",
		recipient_email: "teamlead@godevflow.local",
		subject: "",
		message: "",
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
	const leave = () => navigate({ to: "/requests" });
	const submit = async (event) => {
		event.preventDefault();
		if (busy || !form.subject.trim() || !form.message.trim()) return;
		setBusy(true);
		setError("");
		try {
			await createRecord("AccessRequest", {
				...form,
				subject: form.subject.trim(),
				message: form.message.trim(),
				status: "pending",
			});
			toast.success("Запрос отправлен");
			await leave();
		} catch (reason) {
			setError(reason.message || "Не удалось отправить запрос");
		} finally {
			setBusy(false);
		}
	};
	return (
		<div className="mx-auto max-w-3xl space-y-5">
			<PageHeader title="Новый запрос" />
			<form className="panel grid gap-5" onSubmit={submit}>
				<Field label="Тип запроса">
					<SelectInput
						value={form.type}
						onChange={set("type")}
						options={[
							{ value: "access", label: "Доступ к данным" },
							{ value: "document", label: "Добавить документ" },
							{ value: "feature", label: "Добавить блок" },
							{ value: "message", label: "Сообщение Team Lead" },
						]}
					/>
				</Field>
				<Field label="Ресурс">
					<TextInput value={form.resource} onChange={set("resource")} />
				</Field>
				<Field label="Получатель">
					<TextInput
						type="email"
						value={form.recipient_email}
						onChange={set("recipient_email")}
						required
					/>
				</Field>
				<Field label="Тема">
					<TextInput value={form.subject} onChange={set("subject")} required />
				</Field>
				<Field label="Сообщение">
					<TextArea value={form.message} onChange={set("message")} required />
				</Field>
				{error && (
					<p role="alert" className="text-sm text-red-600">
						{error}
					</p>
				)}
				<div className="flex justify-end gap-2">
					<ActionButton variant="outline" disabled={busy} onClick={leave}>
						Отмена
					</ActionButton>
					<ActionButton type="submit" disabled={busy}>
						{busy ? "Отправляем…" : "Отправить"}
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
