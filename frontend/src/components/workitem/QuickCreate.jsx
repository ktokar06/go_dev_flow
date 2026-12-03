import { useState } from "react";
import { useNavigate } from "lib/navigation";
import { useCollection } from "hooks/useCollection";
import { createRecord } from "lib/records";
import { toast } from "lib/toast";
import {
	Dialog,
	DialogContent,
	DialogTitle,
	DialogDescription,
} from "components/ui/dialog";
import {
	Field,
	SelectInput,
	TextArea,
	TextInput,
} from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { ErrorState } from "components/common/States";

const kinds = {
	Task: {
		title: "Создать задачу",
		back: "/tasks",
		to: "/tasks/$taskId",
		param: "taskId",
		defaults: { type: "task", status: "todo", priority: "medium" },
	},
	Defect: {
		title: "Создать баг-репорт",
		back: "/defects",
		to: "/defects/$defectId",
		param: "defectId",
		defaults: { status: "open", severity: "major", environment: "stage" },
	},
	TestCase: {
		title: "Создать тест-кейс",
		back: "/testing",
		to: "/testing/$testCaseId",
		param: "testCaseId",
		defaults: {
			type: "manual",
			status: "active",
			priority: "medium",
			last_result: "not_run",
			steps_done: [],
		},
	},
};

export default function QuickCreate({ entity, initial = {} }) {
	const config = kinds[entity];
	const navigate = useNavigate();
	const projects = useCollection("Project", { sort: "name" });
	const [form, setForm] = useState({
		title: "",
		description: "",
		project_id: initial.project_id || "",
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const projectId = form.project_id || projects.items[0]?.id || "";
	const leave = () => {
		if (!busy) navigate({ to: config.back });
	};
	const set = (key) => (event) =>
		setForm((value) => ({ ...value, [key]: event.target.value }));
	const submit = async (event) => {
		event.preventDefault();
		if (busy || !form.title.trim() || !projectId) return;
		setBusy(true);
		setError("");
		try {
			const item = await createRecord(entity, {
				...config.defaults,
				...initial,
				...form,
				title: form.title.trim(),
				project_id: projectId,
				...(entity === "Task"
					? {
							project_name:
								projects.items.find(
									(project) => project.id === projectId,
								)?.name || "",
						}
					: {}),
			});
			toast.success(`${item.issue_key || item.code || "Запись"} создана`);
			navigate({ to: config.to, params: { [config.param]: item.id } });
		} catch (reason) {
			setError(
				reason.message || "Не удалось сохранить. Попробуйте ещё раз.",
			);
		} finally {
			setBusy(false);
		}
	};
	return (
		<Dialog open onOpenChange={(open) => !open && leave()}>
			<DialogContent
				hideClose={busy}
				className="app-quick-create"
				onEscapeKeyDown={(event) => busy && event.preventDefault()}
				onPointerDownOutside={(event) => event.preventDefault()}
			>
				<DialogTitle>{config.title}</DialogTitle>
				<DialogDescription>
					После создания откроется карточка. В ней можно заполнить
					подробности и изменить поля.
				</DialogDescription>
				{projects.error ? (
					<ErrorState
						error={projects.error}
						onRetry={projects.retry}
					/>
				) : (
					<form
						onSubmit={submit}
						className="grid gap-5"
						aria-busy={busy}
					>
						<Field label="Проект" required>
							<SelectInput
								value={projectId}
								disabled={busy || projects.loading}
								onChange={set("project_id")}
								options={
									projects.items.length
										? projects.items.map((p) => ({
												value: p.id,
												label: `${p.key || ""} · ${p.name}`,
											}))
										: [
												{
													value: "",
													label: projects.loading
														? "Загружаем проекты…"
														: "Сначала создайте проект",
												},
											]
								}
							/>
						</Field>
						<Field label="Название" required>
							<TextInput
								autoFocus
								required
								maxLength={500}
								value={form.title}
								onChange={set("title")}
								disabled={busy}
								placeholder="Что нужно сделать или проверить?"
							/>
						</Field>
						<Field
							label="Описание"
							hint="Необязательно. Шаги, результаты и исполнителя можно добавить в карточке."
						>
							<TextArea
								value={form.description}
								onChange={set("description")}
								disabled={busy}
								rows={5}
							/>
						</Field>
						{error && (
							<p role="alert" className="gdf-error-text">
								{error}
							</p>
						)}
						<div className="flex justify-end gap-2">
							<ActionButton
								variant="outline"
								disabled={busy}
								onClick={leave}
							>
								Отмена
							</ActionButton>
							<ActionButton
								type="submit"
								disabled={
									busy ||
									projects.loading ||
									!projectId ||
									!form.title.trim()
								}
							>
								{busy ? "Создаём…" : "Создать"}
							</ActionButton>
						</div>
					</form>
				)}
			</DialogContent>
		</Dialog>
	);
}