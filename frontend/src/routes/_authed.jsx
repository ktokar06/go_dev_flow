import { useState } from "react";
import {
	defineRoute as createFileRoute,
	Outlet,
	useRouterState,
	Navigate,
	Link,
} from "lib/navigation";
import AppShell from "components/shell/AppShell";
import {
	Dialog,
	DialogContent,
	DialogTitle,
	DialogDescription,
} from "components/ui/dialog";
import { LoadingState } from "components/common/States";
import { useAuth } from "lib/AuthContext";
import StatusError from "components/StatusError";
import { canAccessPath, hasPermission } from "lib/roles";
import { useCollection } from "hooks/useCollection";

export const Route = createFileRoute("/_authed")({
	component: AuthedLayout,
});

function AuthedLayout() {
	const { user, isLoadingAuth, authError, refresh } = useAuth();
	const href = useRouterState({ select: (state) => state.location.href });
	if (isLoadingAuth)
		return (
			<div className="p-8">
				<LoadingState label="Проверяем сессию…" />
			</div>
		);
	if (authError)
		return (
			<StatusError
				status={authError.status || 500}
				error={authError}
				onRetry={refresh}
			/>
		);
	if (!user) return <Navigate to="/login" search={{ returnTo: href }} />;
	return <WorkspaceLayout key={user.workspace?.id || "none"} user={user} />;
}

function WorkspaceLayout({ user }) {
	const [onboardingDismissed, setOnboardingDismissed] = useState(false);
	const projects = useCollection("Project", {
		sort: "name",
		enabled: Boolean(user?.workspace),
	});
	const path = useRouterState({ select: (state) => state.location.pathname });
	const onboarding =
		!onboardingDismissed &&
		!!user?.workspace &&
		path === "/dashboard" &&
		hasPermission(user, "manage_projects") &&
		!projects.loading &&
		!projects.error &&
		projects.items.length === 0;
	return (
		<AppShell>
			<RoleOutlet user={user} />
			<Dialog
				open={onboarding}
				onOpenChange={(open) => !open && setOnboardingDismissed(true)}
			>
				<DialogContent>
					<DialogTitle>Создайте первый проект</DialogTitle>
					<DialogDescription>
						Выберите направление команды и способ работы, затем
						задайте название и ключ проекта.
					</DialogDescription>
					<Link to="/projects/new" className="ds-btn ds-btn-primary">
						Настроить проект
					</Link>
				</DialogContent>
			</Dialog>
		</AppShell>
	);
}

function RoleOutlet({ user }) {
	const path = useRouterState({ select: (state) => state.location.pathname });
	if (
		user &&
		!user.workspace &&
		path !== "/workspaces" &&
		path !== "/settings"
	)
		return <Navigate to="/workspaces" />;
	return user && !canAccessPath(user, path) ? (
		<StatusError status={403} />
	) : (
		<Outlet />
	);
}