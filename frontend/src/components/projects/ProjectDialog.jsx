import { useEffect, useState } from "react";
import { entities } from "api/client";
import {
	Field,
	SelectInput,
	TextArea,
	TextInput,
} from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { createRecord } from "lib/records";

const steps = ["Направление", "Процесс", "Данные проекта"];
const types = [
	{ value: "software", label: "Разработка ПО" },
	{ value: "business", label: "Бизнес-проект" },
	{ value: "service", label: "Сервис и поддержка" },
];

export default function ProjectDialog({
	onOpenChange,
	onCreated,
	onBusyChange,
}) {
	const [step, setStep] = useState(0);
	const [form, setForm] = useState({
		name: "",
		key: "",
		description: "",
		project_type: "software",
		methodology: "kanban",
		owner_id: "",
		target_date: "",
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [created, setCreated] = useState(null);
	const [stage, setStage] = useState("");
	const [complete, setComplete] = useState(false);
	const [members, setMembers] = useState([]);
	const [membersLoading, setMembersLoading] = useState(true);
	const [membersError, setMembersError] = useState("");
	useEffect(() => {
		const controller = new AbortController();
		entities.TeamMember.list("name", 300, { signal: controller.signal })
			.then(setMembers)
			.catch((reason) => {
				if (!controller.signal.aborted)
					setMembersError(
						reason.message || "Не удалось загрузить участников",
					);
			})
			.finally(() => {
				if (!controller.signal.aborted) setMembersLoading(false);
			});
		return () => controller.abort();
	}, []);
	const set = (key) => (event) =>
		setForm((value) => ({ ...value, [key]: event.target.value }));
	const submit = async (event) => {
		event.preventDefault();
		if (busy) return;
		if (step < 2) {
			setStep(step + 1);
			return;
		}
		if (!form.name.trim() || !/^[A-Z][A-Z0-9]{1,5}$/.test(form.key)) {
			setError(
				"Введите название и ключ: 2–6 латинских букв или цифр, начиная с буквы.",
			);
			return;
		}
		setBusy(true);
		onBusyChange?.(true);
		setError("");
		let project = created;
		try {
			if (!project) {
				setStage("Сохраняем проект…");
				project = await createRecord("Project", {
					...form,
					owner_id: form.owner_id || null,
					name: form.name.trim(),
					status: "active",
					progress: 0,
					start_date: new Date().toISOString().slice(0, 10),
					workflow: `${form.methodology}-default`,
				});
				setCreated(project);
			}
			if (form.methodology === "scrum") {
				setStage("Создаём первый спринт…");
				await createRecord("Sprint", {
					name: "Sprint 1",
					project_id: project.id,
					status: "planning",
					goal: "",
					start_date: new Date().toISOString().slice(0, 10),
					end_date: new Date(Date.now() + 12096e5)
						.toISOString()
						.slice(0, 10),
				});
			}
			setComplete(true);
		} catch (reason) {
			setError(
				project
					? `Проект создан, но настройка спринта не завершена: ${reason.message}. Можно повторить или открыть проект.`
					: reason.message || "Не удалось создать проект.",
			);
		} finally {
			setBusy(false);
			onBusyChange?.(false);
		}
	};
	if (busy)
		return (
			<section
				className="app-project-progress"
				aria-live="polite"
				aria-busy="true"
			>
				<span className="app-progress-spinner" aria-hidden="true" />
				<h3>Подождите, создаём проект</h3>
				<p>{stage}</p>
				<p className="text-sm text-muted-foreground">
					Настраиваем «{form.name}». Не закрывайте это окно до
					завершения.
				</p>
			</section>
		);
	if (complete)
		return (
			<section className="app-project-progress" aria-live="polite">
				<span className="app-project-success" aria-hidden="true">
					✓
				</span>
				<h3>Проект создан</h3>
				<p>
					<strong>{created.name}</strong> · {created.key}
				</p>
				<p className="text-sm text-muted-foreground">
					{form.methodology === "scrum"
						? "Проект и первый спринт готовы. Можно планировать задачи."
						: "Проект готов. Можно добавлять задачи на доску."}
				</p>
				<ActionButton onClick={() => onCreated(created)}>
					Открыть проект
				</ActionButton>
			</section>
		);
	return (
		<form onSubmit={submit} className="grid gap-6">
			<ol
				className="flex flex-wrap gap-3 text-sm"
				aria-label="Этапы создания"
			>
				{steps.map((label, index) => (
					<li
						key={label}
						aria-current={index === step ? "step" : undefined}
						className={
							index === step
								? "font-semibold"
								: "text-muted-foreground"
						}
					>
						{index + 1}. {label}
					</li>
				))}
			</ol>
			{step === 0 && (
				<fieldset className="grid gap-3">
					<legend className="mb-4 text-lg font-semibold">
						Чем занимается ваша команда?
					</legend>
					{types.map((type) => (
						<label className="app-project-choice" key={type.value}>
							<input
								type="radio"
								name="project-type"
								value={type.value}
								checked={form.project_type === type.value}
								onChange={set("project_type")}
							/>
							<span>{type.label}</span>
						</label>
					))}
				</fieldset>
			)}
			{step === 1 && (
				<fieldset className="grid gap-3">
					<legend className="mb-4 text-lg font-semibold">
						Как организовать работу?
					</legend>
					{[
						{
							value: "kanban",
							label: "Kanban",
							hint: "Непрерывный поток задач на доске.",
						},
						{
							value: "scrum",
							label: "Scrum",
							hint: "Планирование работы спринтами. Создадим первый спринт.",
						},
						{
							value: "waterfall",
							label: "WaterFall",
							hint: "Последовательные этапы: требования, разработка, тестирование и выпуск.",
						},
					].map((method) => (
						<label
							className="app-project-choice"
							key={method.value}
						>
							<input
								type="radio"
								name="methodology"
								value={method.value}
								checked={form.methodology === method.value}
								onChange={set("methodology")}
							/>
							<span>
								<strong>{method.label}</strong>
								<span className="mt-1 block text-sm text-muted-foreground">
									{method.hint}
								</span>
							</span>
						</label>
					))}
				</fieldset>
			)}
			{step === 2 && (
				<fieldset
					className="grid gap-4 sm:grid-cols-2"
					disabled={Boolean(created)}
				>
					<legend className="mb-4 text-lg font-semibold">
						Дайте проекту имя
					</legend>
					<Field label="Название" required className="sm:col-span-2">
						<TextInput
							autoFocus
							required
							value={form.name}
							onChange={set("name")}
						/>
					</Field>
					<Field
						label="Ключ проекта"
						required
						hint="Например KAN. Номера записей: KAN-1, KAN-2."
					>
						<TextInput
							required
							pattern="[A-Z][A-Z0-9]{1,5}"
							maxLength={6}
							value={form.key}
							onChange={(event) =>
								setForm({
									...form,
									key: event.target.value.toUpperCase(),
								})
							}
						/>
					</Field>
					<Field
						label="Владелец"
						hint={
							membersLoading
								? "Загружаем участников…"
								: "Участник текущего рабочего пространства. Можно назначить позднее."
						}
					>
						<SelectInput
							value={form.owner_id}
							onChange={set("owner_id")}
							disabled={membersLoading || Boolean(membersError)}
							options={[
								{ value: "", label: "Без владельца" },
								...members.map((member) => ({
									value: member.id,
									label: `${member.name}${member.email ? ` · ${member.email}` : ""}`,
								})),
							]}
						/>
						{membersError && (
							<p role="alert" className="gdf-error-text text-sm">
								{membersError}. Можно создать проект без
								владельца.
							</p>
						)}
					</Field>
					<Field label="Целевая дата">
						<TextInput
							type="date"
							value={form.target_date}
							onChange={set("target_date")}
						/>
					</Field>
					<Field label="Тип проекта">
						<SelectInput
							value={form.project_type}
							onChange={set("project_type")}
							options={types}
						/>
					</Field>
					<Field label="Описание" className="sm:col-span-2">
						<TextArea
							value={form.description}
							onChange={set("description")}
						/>
					</Field>
				</fieldset>
			)}
			{error && (
				<p role="alert" className="gdf-error-text text-sm">
					{error}
				</p>
			)}
			<div className="flex flex-wrap justify-end gap-2">
				{created ? (
					<ActionButton
						variant="outline"
						onClick={() => onCreated(created)}
					>
						Открыть проект
					</ActionButton>
				) : (
					<ActionButton
						variant="outline"
						onClick={() =>
							step ? setStep(step - 1) : onOpenChange(false)
						}
					>
						{step ? "Назад" : "Отмена"}
					</ActionButton>
				)}
				<ActionButton type="submit">
					{created
						? "Повторить настройку"
						: step === 2
							? "Создать проект"
							: "Продолжить"}
				</ActionButton>
			</div>
		</form>
	);
}