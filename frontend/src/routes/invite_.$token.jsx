import { useEffect, useState } from "react";
import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { Check, Mail } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import { api } from "api/client";
import { useAuth } from "lib/AuthContext";
import { workspacesApi } from "api/workspaces";

export const Route = createFileRoute("/invite_/$token")({
	head: () => ({
		meta: [{ title: "Приглашение в пространство - GoDevFlow" }],
	}),
	component: InvitePage,
});

function InvitePage() {
	const { token } = Route.useParams();
	const { user, isAuthenticated } = useAuth();
	const [invite, setInvite] = useState(null);
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	useEffect(() => {
		let active = true;
		setLoading(true);
		api.fetch(`/api/auth/invite/${encodeURIComponent(token)}`)
			.then((result) => {
				if (active) setInvite(result);
			})
			.catch(() => {
				if (active) setInvite(null);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [token]);
	const expired =
		invite && new Date(invite.expires_at).getTime() < Date.now();

	const emailMatches =
		!invite?.email ||
		invite.email.toLowerCase() === user?.email?.toLowerCase();
	const accept = async () => {
		if (!isAuthenticated || !user || !invite || expired) return;
		if (!emailMatches) {
			setError(
				`Приглашение предназначено для ${invite.email}. Войдите под этим email.`,
			);
			return;
		}
		setBusy(true);
		try {
			await api.fetch("/api/workspace-invites/accept", {
				method: "POST",
				body: { token },
			});
			await workspacesApi.select(invite.workspace_id);
		} catch (reason) {
			setError(reason?.message || "Не удалось принять приглашение.");
		} finally {
			setBusy(false);
		}
	};

	if (loading)
		return (
			<div className="mx-auto max-w-lg px-4 py-20">
				<div className="h-48 animate-pulse rounded-2xl bg-muted/60" />
			</div>
		);
	if (!invite || expired || invite.status === "accepted")
		return (
			<EmptyState
				tall
				icon={Mail}
				title="Приглашение недействительно"
				hint="Ссылка устарела, уже использована или была отозвана."
				action={
					<Link to="/">
						<ActionButton>На главную</ActionButton>
					</Link>
				}
			/>
		);

	return (
		<main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
			<section className="panel w-full max-w-md space-y-4 p-6 text-center">
				<Mail className="mx-auto h-6 w-6" />
				<p className="text-sm text-muted-foreground">
					Приглашение в рабочее пространство
				</p>
				<h1 className="text-2xl font-semibold">
					{invite.workspace_name}
				</h1>
				<p className="text-sm">
					Роль:{" "}
					{invite.role === "admin" ? "Администратор" : "Участник"}.
					Приглашение для {invite.email}.
				</p>
				{error && (
					<p role="alert" className="text-sm text-destructive">
						{error}
					</p>
				)}
				{isAuthenticated ? (
					<ActionButton
						className="w-full"
						onClick={accept}
						disabled={busy || !emailMatches}
					>
						<Check className="h-4 w-4" />
						{busy
							? "Подключаем…"
							: emailMatches
								? "Принять приглашение"
								: "Войдите под указанным email"}
					</ActionButton>
				) : (
					<div className="grid gap-2">
						<Link
							to="/login"
							search={{ returnTo: `/invite/${token}` }}
							className="rounded bg-primary p-3 text-sm text-primary-foreground"
						>
							Войти и принять
						</Link>
						<Link
							to="/register"
							search={{ invite: token }}
							className="rounded border border-border p-3 text-sm"
						>
							Создать аккаунт по приглашению
						</Link>
					</div>
				)}
			</section>
		</main>
	);
}