import { useState } from "react";
import { useCollection } from "hooks/useCollection";
import { createRecord, deleteRecord, updateRecord } from "lib/records";
import { useAuth } from "lib/AuthContext";
import { DataBoundary } from "components/common/States";
import { Field, TextInput } from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";

export default function WorklogPanel({
	entity = "TaskWorklog",
	parentField = "task_id",
	id,
	onSaved,
}) {
	const data = useCollection(entity, {
		filter: { [parentField]: id },
		filterKey: id,
	});
	const { user } = useAuth();
	const [hours, setHours] = useState(1);
	const [note, setNote] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [editing, setEditing] = useState(null);

	const reset = () => {
		setEditing(null);
		setNote("");
		setHours(1);
	};

	const reload = async () => {
		await data.reload();
		await onSaved?.();
	};

	const save = async (event) => {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setError("");

		try {
			const values = { hours: Number(hours), note: note.trim() };

			if (editing) {
				await updateRecord(entity, editing, values);
			} else {
				const date = new Date();
				const workDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
				await createRecord(entity, {
					...values,
					[parentField]: id,
					work_date: workDate,
				});
			}

			reset();
			await reload();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	const remove = async (item) => {
		if (busy) return;
		setBusy(true);
		setError("");

		try {
			await deleteRecord(entity, item.id);
			if (editing === item.id) reset();
			await reload();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="panel space-y-3">
			<h2 className="font-semibold">Учёт времени</h2>
			<form className="space-y-2" onSubmit={save}>
				<Field label="Часы">
					<TextInput
						type="number"
						min="0.01"
						max="24"
						step="0.01"
						required
						value={hours}
						onChange={(event) => setHours(event.target.value)}
					/>
				</Field>
				<Field label="Выполненная работа">
					<TextInput
						required
						value={note}
						onChange={(event) => setNote(event.target.value)}
					/>
				</Field>
				<ActionButton type="submit" disabled={busy || !note.trim()}>
					{busy
						? "Сохраняем…"
						: editing
							? "Сохранить исправление"
							: "Записать время"}
				</ActionButton>
				{editing && (
					<ActionButton
						variant="outline"
						disabled={busy}
						onClick={reset}
					>
						Отменить редактирование
					</ActionButton>
				)}
			</form>
			{error && (
				<p role="alert" className="text-destructive">
					{error}
				</p>
			)}
			<DataBoundary
				loading={data.loading}
				error={data.error}
				onRetry={data.retry}
			>
				<p className="text-sm">
					Всего:{" "}
					{data.items
						.reduce((sum, item) => sum + Number(item.hours), 0)
						.toLocaleString("ru-RU", {
							maximumFractionDigits: 2,
						})}{" "}
					ч
				</p>
				<ul className="space-y-2">
					{data.items.map((item) => (
						<li key={item.id} className="text-sm">
							<p>
								{item.hours} ч · {item.author_name} ·{" "}
								{item.work_date}
							</p>
							<p>{item.note}</p>
							{item.author_id === user?.member_id && (
								<div className="flex flex-wrap gap-2">
									<button
										type="button"
										className="ds-btn"
										disabled={busy}
										onClick={() => {
											setEditing(item.id);
											setHours(item.hours);
											setNote(item.note);
										}}
									>
										Исправить запись
									</button>
									<button
										type="button"
										className="ds-btn"
										disabled={busy}
										onClick={() => remove(item)}
									>
										Удалить запись
									</button>
								</div>
							)}
						</li>
					))}
				</ul>
			</DataBoundary>
		</section>
	);
}