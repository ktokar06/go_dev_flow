import { Link, useNavigate } from "lib/navigation";
import { Bell, LogOut, Menu, Settings, UserRound } from "components/ui/icons";
import { toast } from "lib/toast";
import { useAuth } from "lib/AuthContext";
import { useCollection } from "hooks/useCollection";
import { updateRecord } from "lib/records";
import { canAccessPath, hasPermission, roleLabel } from "lib/roles";
import { initials as getInitials } from "lib/format";
import { internalHref } from "lib/urls";
import { useState } from "react";
import { CreateMenu, ProfileDropdown } from "components/shell/TopbarMenus";
import NotificationsPopover from "components/shell/NotificationsPopover";
import SearchBox from "components/shell/SearchBox";
import WorkspaceSwitcher from "components/workspaces/WorkspaceSwitcher";

export default function Topbar({
	onToggleSidebar,
	sidebarCollapsed,
	sidebarId,
}) {
	const { user, logout } = useAuth();
	const navigate = useNavigate();
	const initials = getInitials(user?.full_name || user?.email);
	const notifications = useCollection("Notification", {
		sort: "-created_date",
		enabled: Boolean(user?.workspace),
		refreshInterval: 30000,
	});
	const [busy, setBusy] = useState(false);
	const permissions = {
		"/tasks": "manage_tasks",
		"/defects": "manage_defects",
		"/testing": "manage_tests",
		"/docs": "manage_documents",
		"/releases": "manage_releases",
	};
	const can = (path) =>
		canAccessPath(user, path) && hasPermission(user, permissions[path]);
	const canCreate = [
		"/tasks",
		"/defects",
		"/testing",
		"/docs",
		"/releases",
	].some(can);
	const markRead = async (id) => {
		try {
			await updateRecord("Notification", id, { read: true });
			await notifications.reload();
		} catch {
			toast.error("Не удалось отметить уведомление");
		}
	};

	const markAll = async () => {
		if (busy) return;
		setBusy(true);
		const unread = notifications.items.filter((item) => !item.read);
		try {
			const results = [];
			for (let offset = 0; offset < unread.length; offset += 10) {
				results.push(
					...(await Promise.allSettled(
						unread
							.slice(offset, offset + 10)
							.map((item) =>
								updateRecord("Notification", item.id, {
									read: true,
								}),
							),
					)),
				);
			}
			await notifications.reload();
			if (results.some((result) => result.status === "rejected"))
				throw new Error("partial");
			toast.success("Все уведомления прочитаны");
		} catch {
			toast.error("Часть уведомлений не обновилась");
		} finally {
			setBusy(false);
		}
	};

	const openNotification = async (item) => {
		if (!item.read) markRead(item.id);
		const href = internalHref(item.href);
		if (!canAccessPath(user, href.split(/[?#]/)[0])) {
			toast.error("Нет доступа к разделу уведомления");
			return;
		}
		const taskMatch = href.match(/^\/tasks\/([^/]+)$/);
		const releaseMatch = href.match(/^\/releases\/([^/]+)$/);
		if (taskMatch)
			navigate({
				to: "/tasks/$taskId",
				params: { taskId: taskMatch[1] },
			});
		else if (releaseMatch)
			navigate({
				to: "/releases/$releaseId",
				params: { releaseId: releaseMatch[1] },
			});
		else navigate({ to: href });
	};

	const profileItems = [
		{
			id: "profile",
			label: "Профиль",
			icon: <UserRound />,
			onSelect: () =>
				navigate({ to: "/settings", search: { tab: "profile" } }),
		},
		{
			id: "notifications",
			label: "Настройки уведомлений",
			icon: <Bell />,
			onSelect: () =>
				navigate({ to: "/settings", search: { tab: "notifications" } }),
		},
		{
			id: "security",
			label: "Настройки аккаунта",
			icon: <Settings />,
			onSelect: () =>
				navigate({ to: "/settings", search: { tab: "security" } }),
		},
		{
			id: "logout",
			label: "Выйти",
			icon: <LogOut />,
			onSelect: () => logout(),
		},
	];

	return (
		<header className="app-topbar sticky top-0 z-30">
			<div className="flex min-h-12 w-full flex-wrap items-center gap-1 px-2 sm:px-3">
				<button
					type="button"
					onClick={onToggleSidebar}
					aria-label={
						sidebarCollapsed
							? "Показать навигацию"
							: "Скрыть навигацию"
					}
					aria-expanded={!sidebarCollapsed}
					aria-controls={sidebarId}
					title={
						sidebarCollapsed
							? "Показать навигацию"
							: "Скрыть навигацию"
					}
					className="gdf-icon-btn"
				>
					<Menu className="h-4 w-4" />
				</button>
				<Link
					to="/dashboard"
					className="ds-wordmark ml-1 hidden px-1 sm:block"
					aria-label="GoDevFlow - центр управления"
				>
					<span>GoDevFlow</span>
				</Link>
				<WorkspaceSwitcher />

				<div className="order-last flex w-full min-w-0 items-center gap-2 pb-2 md:order-none md:mx-auto md:w-auto md:max-w-[560px] md:flex-1 md:px-4 md:pb-0">
					<div className="min-w-0 flex-1">
						{user?.workspace && <SearchBox />}
					</div>
					{canCreate && <CreateMenu can={can} />}
				</div>

				<div className="ml-auto flex items-center gap-0.5">
					<Link
						to="/settings"
						search={{ tab: "profile" }}
						aria-label="Настройки"
						title="Настройки"
						className="gdf-icon-btn"
					>
						<Settings className="h-4 w-4" />
					</Link>
					<NotificationsPopover
						items={notifications.items}
						loading={notifications.loading}
						error={notifications.error}
						onRetry={notifications.retry}
						onOpen={openNotification}
						onMarkRead={markRead}
						onMarkAll={markAll}
						busy={busy}
					/>
					<ProfileDropdown
						user={user}
						initials={initials}
						roleName={
							user?.workspace_role === "owner"
								? "Владелец пространства"
								: user?.role
									? roleLabel(user.role)
									: null
						}
						items={profileItems}
					/>
				</div>
			</div>
		</header>
	);
}