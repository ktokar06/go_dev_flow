import { useEffect, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import {
	Field,
	SelectInput,
	TextArea,
	TextInput,
} from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { createRecord } from "lib/records";
import { MEMBER_STATE, options } from "lib/labels";
import { format } from "lib/dates";

export default function CheckinDialog({ member, open, onOpenChange, onSaved }) {
	const [form, setForm] = useState(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => {
		if (open && member) {
			setForm({
				load: member.load ?? 0,
				progress: member.progress ?? 0,
				state: member.state || "focus",
				current_task: member.current_task || "",
				note: member.note || "",
				daily_rating: member.daily_rating ?? 3,
				daily_comment: member.daily_comment || "",
			});
		}
	}, [open, member]);

	if (!form) return null;

	const set = (key) => (event) =>
		setForm({ ...form, [key]: event.target.value });

	const submit = async (event) => {
		event.preventDefault();
		setBusy(true);
		setError("");
		try {
			const payload = {
				load: Number(form.load) || 0,
				progress: Number(form.progress) || 0,
				state: form.state,
				current_task: form.current_task,
				note: form.note,
				daily_rating: Number(form.daily_rating) || 3,
				daily_comment: form.daily_comment,
				checkin_date: format(new Date(), "yyyy-MM-dd"),
			};
			await createRecord("TeamCheckin", payload);
			onOpenChange(false);
			await onSaved();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[520px]">
				<DialogHeader>
					<DialogTitle>Чек-ин · {member.name}</DialogTitle>
				</DialogHeader>
				<form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
					<Field label="Загруженность, %">
						<TextInput
							type="number"
							min="0"
							max="100"
							value={form.load}
							onChange={set("load")}
						/>
					</Field>
					<Field label="Прогресс задач, %">
						<TextInput
							type="number"
							min="0"
							max="100"
							value={form.progress}
							onChange={set("progress")}
						/>
					</Field>
					<Field label="Состояние">
						<SelectInput
							value={form.state}
							onChange={set("state")}
							options={options(MEMBER_STATE)}
						/>
					</Field>
					<Field label="Текущая задача">
						<TextInput
							value={form.current_task}
							onChange={set("current_task")}
							placeholder="Над чем работает"
						/>
					</Field>
					<div className="sm:col-span-2">
						<Field label="Трудности и заметки">
							<TextArea
								value={form.note}
								onChange={set("note")}
								placeholder="Блокеры, зависимости, потребность в помощи"
							/>
						</Field>
					</div>
					<div className="sm:col-span-2">
						<Field label="Оценка дня (1–5)">
							<div
								className="flex items-center gap-1.5"
								role="radiogroup"
								aria-label="Оценка дня"
							>
								{[1, 2, 3, 4, 5].map((rating) => (
									<button
										key={rating}
										type="button"
										onClick={() =>
											setForm({
												...form,
												daily_rating: rating,
											})
										}
										className={`grid h-9 w-9 place-items-center rounded-lg border text-[12px] font-semibold transition ${form.daily_rating === rating ? "border-accent bg-accent text-accent-foreground" : "border-border bg-card text-muted-foreground hover:border-foreground/30"}`}
										aria-label={`${rating} из 5`}
										aria-pressed={
											form.daily_rating === rating
										}
									>
										{rating}
									</button>
								))}
							</div>
						</Field>
					</div>
					<div className="sm:col-span-2">
						<Field label="Комментарий о сегодняшнем состоянии">
							<TextArea
								value={form.daily_comment}
								onChange={set("daily_comment")}
								placeholder="Как проходит день? Нужна ли помощь?"
							/>
						</Field>
					</div>
					<DialogFooter className="sm:col-span-2">
						{error && (
							<p role="alert" className="text-destructive">
								{error}
							</p>
						)}
						<ActionButton
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={busy}
						>
							Отмена
						</ActionButton>
						<ActionButton type="submit" disabled={busy}>
							{busy ? "Сохраняем…" : "Сохранить чек-ин"}
						</ActionButton>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}