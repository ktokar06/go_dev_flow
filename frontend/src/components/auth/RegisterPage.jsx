import { useState } from "react";
import { Link, useNavigate, useSearch } from "lib/navigation";
import { Eye, EyeOff, UserPlus } from "components/ui/icons";
import Button from "components/common/ActionButton";
import { Input } from "components/common/FormFields";
import { auth } from "api/auth";
import { useAuth } from "lib/AuthContext";
import { AuthLayout } from "components/auth/AuthLayout";

export function RegisterPage() {
	const navigate = useNavigate();
	const search = useSearch({ strict: false });
	const { setUser } = useAuth();
	const [fullName, setFullName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState(null);
	const [loading, setLoading] = useState(false);
	const [showPassword, setShowPassword] = useState(false);
	const [workspaceType, setWorkspaceType] = useState("personal");
	const [companyName, setCompanyName] = useState("");
	const inviteToken = search?.invite || search?.token || "";

	async function onSubmit(event) {
		event.preventDefault();
		setError(null);
		setLoading(true);
		try {
			const user = await auth.register({
				email,
				password,
				full_name: fullName,
				invite_token: inviteToken,
				workspace_type: workspaceType,
				company_name:
					workspaceType === "company" ? companyName : undefined,
			});
			setUser(user);
			navigate({ to: "/dashboard" });
		} catch (err) {
			setError(err?.message || "Не удалось зарегистрироваться.");
		} finally {
			setLoading(false);
		}
	}

	return (
		<AuthLayout
			icon={UserPlus}
			title="Регистрация"
			subtitle={
				inviteToken
					? "Присоединитесь к рабочему пространству по приглашению."
					: "Для своих проектов или совместной работы в компании"
			}
			footer={
				<>
					Уже есть аккаунт?{" "}
					<Link
						to="/login"
						className="font-medium text-foreground underline-offset-4 hover:underline"
					>
						Войти
					</Link>
				</>
			}
		>
			<form onSubmit={onSubmit} className="space-y-4">
				{!inviteToken && (
					<fieldset className="space-y-2">
						<legend className="text-sm font-medium">
							Как будете использовать GoDevFlow?
						</legend>
						<div className="flex flex-wrap items-center gap-x-8 gap-y-1">
							{[
								["personal", "Для себя"],
								["company", "Для компании"],
							].map(([value, label]) => (
								<label
									key={value}
									className={`inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium ${workspaceType === value ? "text-black" : "text-neutral-700"}`}
								>
									<input
										type="radio"
										name="workspace_type"
										className="h-4 w-4 shrink-0 accent-black"
										value={value}
										checked={workspaceType === value}
										onChange={() => setWorkspaceType(value)}
									/>
									{label}
								</label>
							))}
						</div>
						<p className="text-xs text-muted-foreground">
							{workspaceType === "personal"
								? "Личное пространство для ваших проектов. Компанию можно создать позже."
								: "Пространство компании с участниками, ролями и приглашениями."}
						</p>
					</fieldset>
				)}
				{!inviteToken && workspaceType === "company" && (
					<div className="space-y-2">
						<label className="auth-label" htmlFor="company_name">
							Название компании
						</label>
						<Input
							id="company_name"
							required
							maxLength={120}
							value={companyName}
							onChange={(event) =>
								setCompanyName(event.target.value)
							}
							placeholder="Название вашей команды или компании"
						/>
					</div>
				)}
				<div className="space-y-2">
					<label className="auth-label" htmlFor="full_name">
						ФИО
					</label>
					<Input
						id="full_name"
						required
						value={fullName}
						onChange={(e) => setFullName(e.target.value)}
						placeholder="Иван Иванов"
					/>
				</div>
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
					/>
				</div>
				<div className="space-y-2">
					<label className="auth-label" htmlFor="password">
						Пароль
					</label>
					<div className="relative">
						<Input
							id="password"
							type={showPassword ? "text" : "password"}
							autoComplete="new-password"
							required
							minLength={8}
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder="Минимум 8 символов"
							className="pr-10"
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
				{search?.invite && (
					<p className="rounded-lg bg-[#f1f2f4] px-3 py-2 text-xs text-[#292a2e]">
						Приглашение будет применено после регистрации.
					</p>
				)}
				{error && <p className="text-sm text-destructive">{error}</p>}
				<Button
					type="submit"
					className="h-11 w-full font-medium"
					disabled={loading}
				>
					{loading ? "Создаём…" : "Создать аккаунт"}
				</Button>
			</form>
		</AuthLayout>
	);
}