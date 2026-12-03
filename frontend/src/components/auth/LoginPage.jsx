import { useState } from "react";
import { Link, useNavigate, useSearch } from "lib/navigation";
import { Eye, EyeOff } from "components/ui/icons";
import Button from "components/common/ActionButton";
import { Input } from "components/common/FormFields";
import { auth } from "api/auth";
import { useAuth } from "lib/AuthContext";
import { AuthLayout } from "components/auth/AuthLayout";
import { safeReturnTo } from "lib/authReturnTo";

export function LoginPage() {
	const navigate = useNavigate();
	const search = useSearch({ strict: false });
	const { setUser } = useAuth();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState(null);
	const [loading, setLoading] = useState(false);
	const [showPassword, setShowPassword] = useState(false);

	async function onSubmit(event) {
		event.preventDefault();
		setError(null);
		setLoading(true);
		try {
			const user = await auth.login({ email, password });
			setUser(user);
			navigate({ to: safeReturnTo(search) });
		} catch (err) {
			setError(
				err?.status === 401 ||
					/invalid credentials/i.test(err?.message || "")
					? "Неверная почта или пароль. Проверьте раскладку и Caps Lock."
					: err?.status
						? "Сервер не смог выполнить вход. Попробуйте ещё раз."
						: "Нет связи с сервером. Проверьте подключение.",
			);
		} finally {
			setLoading(false);
		}
	}

	return (
		<AuthLayout
			heading="Вход"
			footer={
				<>
					Нет аккаунта?{" "}
					<Link
						to="/register"
						className="font-medium text-foreground underline-offset-4 hover:underline"
					>
						Зарегистрироваться
					</Link>
				</>
			}
		>
			<form onSubmit={onSubmit} className="space-y-4">
				<div className="space-y-2">
					<label className="auth-label" htmlFor="email">
						Почта
					</label>
					<Input
						id="email"
						type="email"
						autoComplete="email"
						required
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						placeholder="you@company.com"
						aria-invalid={error ? true : undefined}
					/>
				</div>
				<div className="space-y-2">
					<div className="flex items-center justify-between">
						<label className="auth-label" htmlFor="password">
							Пароль
						</label>
						<Link
							to="/forgot-password"
							className="text-xs text-muted-foreground underline-offset-4 hover:underline"
						>
							Забыли пароль?
						</Link>
					</div>
					<div className="relative">
						<Input
							id="password"
							type={showPassword ? "text" : "password"}
							autoComplete="current-password"
							required
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder="••••••••"
							className="pr-10"
							aria-describedby={error ? "login-error" : undefined}
							aria-invalid={error ? true : undefined}
						/>
						<button
							type="button"
							onClick={() => setShowPassword((value) => !value)}
							aria-label={
								showPassword
									? "Скрыть пароль"
									: "Показать пароль"
							}
							className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
						>
							{showPassword ? (
								<EyeOff className="h-4 w-4" />
							) : (
								<Eye className="h-4 w-4" />
							)}
						</button>
					</div>
				</div>
				{error && (
					<p
						id="login-error"
						role="alert"
						className="gdf-error-text text-[13px]"
					>
						{error}
					</p>
				)}
				<Button
					type="submit"
					className="h-11 w-full font-medium"
					disabled={loading}
				>
					{loading ? "Входим…" : "Войти"}
				</Button>
			</form>
		</AuthLayout>
	);
}