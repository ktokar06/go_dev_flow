import { useState } from "react";
import { auth } from "api/auth";
import { Field, TextInput } from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";

export default function PasswordForm({ onCancel }) {
	const [form, setForm] = useState({ current: "", next: "", confirm: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const submit = async (event) => {
		event.preventDefault();
		if (busy) return;
		if (!form.current) return setError("Введите текущий пароль.");
		if (form.next.length < 8)
			return setError("Новый пароль должен быть не короче 8 символов.");
		if (form.next !== form.confirm) return setError("Пароли не совпадают.");
		setBusy(true);
		setError("");
		try {
			await auth.changePassword({
				current: form.current,
				next: form.next,
			});
		} catch (reason) {
			setError(
				reason?.status === 401
					? "Текущий пароль неверный."
					: reason.message || "Не удалось изменить пароль.",
			);
		} finally {
			setBusy(false);
		}
	};
	return (
		<form
			onSubmit={submit}
			className="panel grid max-w-md gap-4"
			aria-label="Смена пароля"
		>
			<h2 className="text-base font-semibold">Смена пароля</h2>
			<p className="text-sm text-muted-foreground">
				После сохранения войдите заново с новым паролем.
			</p>
			{[
				["current", "Текущий пароль"],
				["next", "Новый пароль"],
				["confirm", "Повторите новый пароль"],
			].map(([key, label]) => (
				<Field key={key} label={label} required>
					<TextInput
						name={key}
						type="password"
						autoComplete={
							key === "current"
								? "current-password"
								: "new-password"
						}
						required
						minLength={key === "current" ? undefined : 8}
						value={form[key]}
						disabled={busy}
						onChange={(event) => {
							setForm({ ...form, [key]: event.target.value });
							setError("");
						}}
					/>
				</Field>
			))}
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
			<div className="flex flex-wrap gap-2">
				<ActionButton type="submit" disabled={busy} aria-busy={busy}>
					{busy ? "Сохраняем…" : "Сменить пароль"}
				</ActionButton>
				{onCancel && (
					<ActionButton
						variant="outline"
						disabled={busy}
						onClick={onCancel}
					>
						Отмена
					</ActionButton>
				)}
			</div>
		</form>
	);
}