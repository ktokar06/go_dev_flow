import { useState } from "react";
import { Link } from "lib/navigation";
import { apiFetch, API_PREFIX } from "api/client";
import { LockKeyhole } from "components/ui/icons";
import Button from "components/common/ActionButton";
import { Input } from "components/common/FormFields";
import { AuthLayout } from "components/auth/AuthLayout";

export function ResetPasswordPage() {
	const [password, setPassword] = useState("");
	const [done, setDone] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const token =
		typeof window === "undefined"
			? ""
			: new URLSearchParams(window.location.search).get("token") || "";

	async function onSubmit(event) {
		event.preventDefault();
		setBusy(true);
		setError("");
		try {
			await apiFetch(`${API_PREFIX}/auth/reset-password`, {
				method: "POST",
				body: { token, password },
			});
			setDone(true);
		} catch (reason) {
			setError(reason.message || "Не удалось изменить пароль");
		} finally {
			setBusy(false);
		}
	}

	return (
		<AuthLayout
			icon={LockKeyhole}
			title="Новый пароль"
			subtitle="Задайте новый пароль для входа"
			footer={
				<Link
					to="/login"
					className="font-medium text-foreground underline-offset-4 hover:underline"
				>
					Вернуться ко входу
				</Link>
			}
		>
			{done ? (
				<p
					role="status"
					className="text-center text-sm text-foreground"
				>
					Пароль обновлён. Теперь можно войти с новым паролем.
				</p>
			) : (
				<form onSubmit={onSubmit} className="space-y-4">
					<div className="space-y-2">
						<label className="auth-label" htmlFor="password">
							Новый пароль
						</label>
						<Input
							id="password"
							type="password"
							required
							minLength={8}
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder="Минимум 8 символов"
						/>
					</div>
					{(!token || error) && (
						<p role="alert" className="text-sm text-destructive">
							{error ||
								"В ссылке отсутствует токен восстановления. Обратитесь к администратору."}
						</p>
					)}
					<Button
						type="submit"
						disabled={busy || !token}
						className="h-11 w-full font-medium"
					>
						{busy ? "Сохраняем…" : "Сохранить пароль"}
					</Button>
				</form>
			)}
		</AuthLayout>
	);
}