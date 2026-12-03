import { useEffect, useState } from "react";
import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { toast } from "lib/toast";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import PasswordForm from "components/team/PasswordForm";
import RoleSelection from "components/team/RoleSelection";
import { useAuth } from "lib/AuthContext";
import { roleLabel } from "lib/roles";
import { initials as getInitials } from "lib/format";
import {
	loadNotificationPrefs,
	NOTIFICATION_TYPES,
	saveNotificationPrefs,
} from "lib/notificationPrefs";

export const Route = createFileRoute("/_authed/settings")({
	head: () => ({ meta: [{ title: "Настройки - GoDevFlow" }] }),
	validateSearch: (search) => ({
		tab: ["profile", "notifications", "security"].includes(search.tab)
			? search.tab
			: "profile",
	}),
	component: SettingsPage,
});

const TABS = [
	{ id: "profile", label: "Профиль" },
	{ id: "notifications", label: "Уведомления" },
	{ id: "security", label: "Безопасность" },
];

function SettingsPage() {
	const { tab } = Route.useSearch();
	const navigate = Route.useNavigate();
	const selectTab = (event, index) => {
		let next;
		if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
		else if (event.key === "ArrowLeft")
			next = (index + TABS.length - 1) % TABS.length;
		else if (event.key === "Home") next = 0;
		else if (event.key === "End") next = TABS.length - 1;
		else return;
		event.preventDefault();
		void navigate({ search: { tab: TABS[next].id } });
		document.getElementById(`settings-tab-${TABS[next].id}`)?.focus();
	};
	return (
		<div className="settings-page max-w-3xl space-y-8">
			<PageHeader eyebrow="Аккаунт" title="Настройки" />
			<nav
				role="tablist"
				aria-label="Разделы настроек"
				className="jira-tabs flex"
			>
				{TABS.map((item, index) => (
					<button
						key={item.id}
						role="tab"
						type="button"
						aria-selected={tab === item.id}
						id={`settings-tab-${item.id}`}
						aria-controls="settings-panel"
						tabIndex={tab === item.id ? 0 : -1}
						onKeyDown={(event) => selectTab(event, index)}
						onClick={() => navigate({ search: { tab: item.id } })}
						className={`jira-tab relative ${tab === item.id ? "is-active font-semibold" : ""}`}
					>
						{item.label}
					</button>
				))}
			</nav>
			<div
				id="settings-panel"
				role="tabpanel"
				aria-labelledby={`settings-tab-${tab}`}
				tabIndex={0}
				className="space-y-10"
			>
				{tab === "profile" && <ProfileTab />}
				{tab === "notifications" && <NotificationsTab />}
				{tab === "security" && <PasswordForm />}
			</div>
		</div>
	);
}

function ProfileTab() {
	const { user } = useAuth();
	const initials = getInitials(user?.full_name || user?.email);
	const workspaceRoles = {
		owner: "Владелец",
		admin: "Администратор",
		member: "Участник",
		guest: "Гость",
	};
	const details = [
		["Имя", user?.full_name || "Не указано"],
		["Электронная почта", user?.email || "Не указана"],
		["Рабочее пространство", user?.workspace?.name || "Не выбрано"],
		[
			"Тип пространства",
			user?.workspace?.type === "company"
				? "Компания"
				: user?.workspace?.type === "personal"
					? "Личное"
					: "Не указан",
		],
		[
			"Роль в пространстве",
			workspaceRoles[user?.workspace_role] || "Не назначена",
		],
		[
			"Специализация",
			user?.professional_role
				? roleLabel(user.professional_role)
				: "Не указана",
		],
		["Доступных пространств", user?.workspaces?.length ?? 0],
		["ID аккаунта", user?.id || "-"],
	];
	return (
		<section className="panel space-y-4">
			<div className="flex items-center gap-4">
				<span
					aria-hidden="true"
					className="ds-avatar !h-16 !w-16 !text-[22px]"
				>
					{initials}
				</span>
				<div className="min-w-0 [overflow-wrap:anywhere]">
					<p className="text-[20px] font-semibold">
						{user?.full_name || "Без имени"}
					</p>
					<p className="text-[14px] text-[var(--ds-text-subtle)]">
						{user?.email}
					</p>
					<span className="chip-info mt-2">
						{roleLabel(user?.role)}
					</span>
				</div>
			</div>
			<dl className="grid gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-2">
				{details.map(([label, value]) => (
					<div key={label} className="min-w-0">
						<dt className="text-xs text-muted-foreground">
							{label}
						</dt>
						<dd className="mt-1 text-sm [overflow-wrap:anywhere]">
							{value}
						</dd>
					</div>
				))}
			</dl>
			{user?.member_id && (
				<Link
					to="/team/$memberId"
					params={{ memberId: user.member_id }}
					className="ds-btn ds-btn-subtle"
				>
					Профиль в команде
				</Link>
			)}
			<RoleSelection
				key={`${user?.id}:${user?.workspace?.id}`}
				roles={user?.professional_roles || [user?.professional_role]}
			/>
			<p className="text-[13px] text-[var(--ds-text-subtle)]">
				Права определяются вашей ролью в выбранном рабочем пространстве.
			</p>
		</section>
	);
}

function NotificationsTab() {
	const [prefs, setPrefs] = useState(loadNotificationPrefs);
	const [saved, setSaved] = useState(false);
	useEffect(() => setSaved(false), [prefs]);
	const toggle = (key, channel) =>
		setPrefs((current) => ({
			...current,
			[key]: { ...current[key], [channel]: !current[key][channel] },
		}));
	const save = () => {
		saveNotificationPrefs(prefs);
		setSaved(true);
		toast.success("Настройки уведомлений сохранены");
	};
	return (
		<section className="panel">
			<h2 className="text-[16px] font-semibold">Что присылать</h2>
			<p className="mt-1 text-[13px] text-[var(--ds-text-subtle)]">
				«В приложении» - колокольчик в шапке. «Звук» - сигнал при новом
				событии.
			</p>
			<table className="mt-6 w-full text-[14px]">
				<caption className="sr-only">
					Каналы уведомлений для каждого события
				</caption>
				<thead>
					<tr className="text-left text-[12px] text-[var(--ds-text-subtle)]">
						<th scope="col" className="py-2 font-semibold">
							Событие
						</th>
						<th
							scope="col"
							className="w-32 py-2 text-center font-semibold"
						>
							В приложении
						</th>
						<th
							scope="col"
							className="w-24 py-2 text-center font-semibold"
						>
							Звук
						</th>
					</tr>
				</thead>
				<tbody className="divide-y">
					{NOTIFICATION_TYPES.map((type) => (
						<tr key={type.id}>
							<td className="py-3">
								<span className="block font-medium">
									{type.label}
								</span>
								<span className="text-[12px] text-[var(--ds-text-subtle)]">
									{type.hint}
								</span>
							</td>
							{["inApp", "sound"].map((channel) => (
								<td key={channel} className="text-center">
									<label className="settings-check">
										<input
											type="checkbox"
											checked={prefs[type.id][channel]}
											onChange={() =>
												toggle(type.id, channel)
											}
											aria-label={`${type.label}: ${channel === "inApp" ? "в приложении" : "звук"}`}
											className="h-5 w-5 accent-[var(--ds-link)]"
										/>
									</label>
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
			<div className="mt-4 flex items-center gap-3">
				<ActionButton onClick={save}>Сохранить настройки</ActionButton>
				{saved && (
					<span role="status" className="gdf-ok-text text-[13px]">
						Сохранено
					</span>
				)}
			</div>
		</section>
	);
}