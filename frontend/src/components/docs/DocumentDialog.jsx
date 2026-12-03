import { useEffect, useState } from "react";
import {
	Field,
	SelectInput,
	TextArea,
	TextInput,
} from "components/common/FormFields";
import AttachmentPicker from "components/files/AttachmentPicker";
import ActionButton from "components/common/ActionButton";
import { createRecord } from "lib/records";
import { DOC_STATUS, DOC_TYPE, options } from "lib/labels";

const EMPTY = {
	title: "",
	project_id: "",
	type: "spec",
	status: "draft",
	version: "1.0",
	owner_name: "",
	summary: "",
	content: "",
	attachments: [],
};

export default function DocumentDialog({
	open,
	onOpenChange,
	projects = [],
	onCreated,
	defaultType = "spec",
	typeOptions,
}) {
	const [form, setForm] = useState({ ...EMPTY, type: defaultType });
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
		if (busy || !form.title.trim()) return;
		setError("");
		setBusy(true);
		try {
			const project = projects.find(
				(item) => item.id === form.project_id,
			);
			const created = await createRecord("Document", {
				...form,
				project_name: project?.name || "",
			});
			setForm(EMPTY);
			onOpenChange(false);
			await onCreated(created);
		} catch (reason) {
			setError(
				reason.message ||
					"Не удалось сохранить документ. Попробуйте ещё раз.",
			);
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="panel">
			<form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
				<div className="sm:col-span-2">
					<Field label="Название">
						<TextInput
							value={form.title}
							onChange={set("title")}
							placeholder="Спецификация онлайн-платежей"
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
				<Field label="Тип документа">
					<SelectInput
						value={form.type}
						onChange={set("type")}
						options={typeOptions || options(DOC_TYPE)}
					/>
				</Field>
				<Field label="Статус">
					<SelectInput
						value={form.status}
						onChange={set("status")}
						options={options(DOC_STATUS)}
					/>
				</Field>
				<Field label="Версия">
					<TextInput
						value={form.version}
						onChange={set("version")}
						placeholder="1.0"
					/>
				</Field>
				<div className="sm:col-span-2">
					<Field label="Автор">
						<TextInput
							value={form.owner_name}
							onChange={set("owner_name")}
							placeholder="Имя и фамилия"
						/>
					</Field>
				</div>
				<div className="sm:col-span-2">
					<Field label="Краткое содержание">
						<TextArea
							value={form.summary}
							onChange={set("summary")}
							placeholder="О чём документ в одном-двух предложениях"
						/>
					</Field>
				</div>
				<div className="sm:col-span-2">
					<Field
						label="Текст документа"
						hint="Поддерживаются заголовки «## » и списки «- »."
					>
						<TextArea
							value={form.content}
							onChange={set("content")}
							className="min-h-[140px] font-mono text-[12px]"
							placeholder={
								"## Назначение\nКраткое описание раздела"
							}
						/>
					</Field>
				</div>
				<div className="sm:col-span-2">
					<Field
						label="Файлы и папки"
						hint="Можно прикрепить любые файлы или целую папку."
					>
						<AttachmentPicker
							attachments={form.attachments}
							onChange={(attachments) =>
								setForm({ ...form, attachments })
							}
						/>
					</Field>
				</div>
				{error && (
					<p
						role="alert"
						className="text-sm text-destructive sm:col-span-2"
					>
						{error}
					</p>
				)}
				<div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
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
						{busy ? "Сохраняем…" : "Создать документ"}
					</ActionButton>
				</div>
			</form>
		</section>
	);
}