import { useState } from "react";
import { Link } from "lib/navigation";
import { KeyRound } from "components/ui/icons";
import Button from "components/common/ActionButton";
import { Input } from "components/common/FormFields";
import { AuthLayout } from "components/auth/AuthLayout";
import { api, API_PREFIX } from "api/client";

export function ForgotPasswordPage() {
	const [email, setEmail] = useState("");
	const [sent, setSent] = useState(false);
	const [error, setError] = useState("");

	async function onSubmit(event) {
		event.preventDefault();
		setError("");
		try {
			await api.fetch(`${API_PREFIX}/auth/forgot-password`, {
				method: "POST",
				body: { email },
			});
			setSent(true);
		} catch (err) {
			setError(err.message || "Не удалось отправить запрос");
		}
	}

	return (
		<AuthLayout
			icon={KeyRound}
			title="Восстановление доступа"
			subtitle="Укажите почту, и мы пришлём ссылку для сброса пароля"
			footer={
				<Link
					to="/login"
					className="font-medium text-foreground underline-offset-4 hover:underline"
				>
					Вернуться ко входу
				</Link>
			}
		>
			{sent ? (
				<p className="text-center text-sm text-foreground">
					Если такой адрес зарегистрирован, письмо со ссылкой уже
					отправлено.
				</p>
			) : (
				<form onSubmit={onSubmit} className="space-y-4">
					<div className="space-y-2">
						<label className="auth-label" htmlFor="email">
							Почта
						</label>
						<Input
							id="email"
							type="email"
							required
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder="you@company.com"
						/>
					</div>
					{error ? (
						<p role="alert" className="text-sm text-destructive">
							{error}
						</p>
					) : null}
					<Button type="submit" className="h-11 w-full font-medium">
						Отправить ссылку
					</Button>
				</form>
			)}
		</AuthLayout>
	);
}