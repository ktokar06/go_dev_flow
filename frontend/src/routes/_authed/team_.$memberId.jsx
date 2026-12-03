import { useState } from "react";
import {
	Link,
	Outlet,
	defineRoute as createFileRoute,
	useRouterState,
} from "lib/navigation";
import {
	Building2,
	Mail,
	Pencil,
	Phone,
	RefreshCw,
	ShieldCheck,
	UsersRound,
} from "components/ui/icons";
import { ArrowLeft } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import MemberAvatar from "components/team/MemberAvatar";
import MemberProfileDialog from "components/team/MemberProfileDialog";
import { useCollection } from "hooks/useCollection";
import { MEMBER_STATE, STREAM } from "lib/labels";
import { cn } from "lib/utils";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";
import { gradeLabel } from "lib/seniority";
import PasswordForm from "components/team/PasswordForm";
import CheckinDialog from "components/team/CheckinDialog";
import { DataBoundary } from "components/common/States";

export const Route = createFileRoute("/_authed/team_/$memberId")({
	head: () => ({ meta: [{ title: "Профиль сотрудника - GoDevFlow" }] }),
	component: MemberLayout,
});

const TABS = [
	{ label: "Профиль", to: "/team/$memberId", exact: true },
	{ label: "Задачи", to: "/team/$memberId/tasks" },
];

function MemberLayout() {
	const { memberId } = Route.useParams();
	const path = useRouterState({ select: (state) => state.location.pathname });
	const {
		items: members,
		loading,
		reload,
	} = useCollection("TeamMember", { sort: "name" });
	const [editOpen, setEditOpen] = useState(false);
	const [passwordOpen, setPasswordOpen] = useState(false);
	const [checkinOpen, setCheckinOpen] = useState(false);
	const checkins = useCollection("TeamCheckin", {
		filter: { member_id: memberId },
		filterKey: memberId,
		sort: "-created_at",
	});
	const { user } = useAuth();

	const member = members.find((item) => item.id === memberId);
	const isOwnProfile = member && member.email === user?.email;
	const canEdit = hasPermission(user, "manage_team");

	if (loading)
		return <div className="h-56 animate-pulse rounded-2xl bg-muted/60" />;

	if (!member) {
		return (
			<div className="space-y-4">
				<Link
					to="/team"
					className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground transition hover:text-foreground"
				>
					<ArrowLeft className="h-3.5 w-3.5" /> К опоре
				</Link>
				<EmptyState
					title="Сотрудник не найден"
					hint="Возможно, карточка была удалена."
				/>
			</div>
		);
	}

	return (
		<div className="space-y-4">
			<Link
				to="/team"
				className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground transition hover:text-foreground"
			>
				<ArrowLeft className="h-3.5 w-3.5" /> К опоре
			</Link>

			<section className="panel overflow-hidden">
				<div className="flex flex-wrap items-start gap-4 p-4">
					<MemberAvatar member={member} size="lg" />

					<div className="min-w-0 flex-1">
						<div className="flex flex-wrap items-center gap-1.5">
							<StatusChip
								map={MEMBER_STATE}
								value={member.state}
								dot
							/>
							<span
								className={cn(
									"chip",
									STREAM[member.stream || "backend"]
										?.className,
								)}
							>
								{STREAM[member.stream || "backend"]?.label ||
									"Направление"}
							</span>
							<span className="chip-idle">
								{gradeLabel(member.seniority)}
							</span>
						</div>
						<h1 className="mt-1.5 text-[20px] font-semibold leading-tight tracking-tight">
							{member.name}
						</h1>
						<p className="text-[11.5px] text-muted-foreground">
							{member.role || "Должность не указана"}
							{member.specialty ? ` · ${member.specialty}` : ""}
						</p>
						<div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
							<span className="inline-flex items-center gap-1">
								<Building2 className="h-3 w-3" />
								{member.company || "GoDevFlow"}
							</span>
							<span className="inline-flex items-center gap-1">
								<UsersRound className="h-3 w-3" />
								{member.team ||
									member.stream ||
									"Команда не указана"}
							</span>
							<span className="inline-flex items-center gap-1">
								<Mail className="h-3 w-3" />
								{member.email || "почта не указана"}
							</span>
							{member.phone && (
								<span className="inline-flex items-center gap-1">
									<Phone className="h-3 w-3" />
									{member.phone}
								</span>
							)}
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						{canEdit && (
							<ActionButton
								variant="outline"
								onClick={() => setEditOpen(true)}
							>
								<Pencil className="h-3 w-3" />
								Редактировать
							</ActionButton>
						)}
						{isOwnProfile && (
							<ActionButton onClick={() => setCheckinOpen(true)}>
								<RefreshCw className="h-3 w-3" />
								{isOwnProfile ? "Мой чек-ин" : "Чек-ин"}
							</ActionButton>
						)}
						{isOwnProfile && (
							<ActionButton
								variant="outline"
								aria-expanded={passwordOpen}
								aria-controls="profile-password"
								onClick={() =>
									setPasswordOpen((value) => !value)
								}
							>
								<ShieldCheck className="h-3 w-3" /> Пароль
							</ActionButton>
						)}
					</div>
				</div>

				<nav className="scroll-thin flex gap-1.5 overflow-x-auto border-t border-border/70 px-3 py-2">
					{TABS.map((tab) => {
						const active = tab.exact
							? path === `/team/${memberId}`
							: path.startsWith(
									`/team/${memberId}${tab.to.replace("/team/$memberId", "")}`,
								);
						return (
							<Link
								key={tab.to}
								to={tab.to}
								params={{ memberId }}
								aria-current={active ? "page" : undefined}
								className={cn(
									"shrink-0 whitespace-nowrap px-2.5 py-1.5 text-sm",
									active
										? "font-semibold text-foreground"
										: "text-muted-foreground",
								)}
							>
								{tab.label}
							</Link>
						);
					})}
				</nav>
			</section>

			<section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				<Info
					icon={Building2}
					label="Компания"
					value={member.company || "GoDevFlow"}
				/>
				<Info
					icon={UsersRound}
					label="Команда"
					value={member.team || "-"}
				/>
				<Info
					icon={UsersRound}
					label="Руководитель"
					value={member.team_lead || "-"}
				/>
				<Info
					icon={ShieldCheck}
					label="Грейд"
					value={gradeLabel(member.seniority)}
				/>
				<Info
					icon={ShieldCheck}
					label="Состояние"
					value={
						member.note ||
						member.current_task ||
						"Состояние не заполнено"
					}
				/>
			</section>

			{isOwnProfile && passwordOpen && (
				<div id="profile-password">
					<PasswordForm onCancel={() => setPasswordOpen(false)} />
				</div>
			)}
			<Outlet />

			{path === `/team/${memberId}` && (
				<section className="panel space-y-3">
					<h2 className="font-semibold">История чек-инов</h2>
					<DataBoundary
						loading={checkins.loading}
						error={checkins.error}
						onRetry={checkins.retry}
					>
						{!checkins.items.length && <p>Чек-инов пока нет.</p>}
						<ul className="space-y-3">
							{checkins.items.map((item) => (
								<li key={item.id}>
									<p>
										{item.checkin_date} · Загрузка{" "}
										{item.load}% · Прогресс {item.progress}%
										· Оценка {item.daily_rating}/5
									</p>
									<p>{item.current_task}</p>
									<p>{item.note}</p>
									<p>{item.daily_comment}</p>
								</li>
							))}
						</ul>
					</DataBoundary>
				</section>
			)}
			{isOwnProfile && (
				<CheckinDialog
					member={member}
					open={checkinOpen}
					onOpenChange={setCheckinOpen}
					onSaved={async () => {
						await reload();
						await checkins.reload();
					}}
				/>
			)}

			<MemberProfileDialog
				member={member}
				open={editOpen}
				onOpenChange={setEditOpen}
				onSaved={reload}
			/>
		</div>
	);
}

function Info({ icon: Icon, label, value }) {
	return (
		<section className="panel p-3">
			<div className="flex items-center gap-1.5 text-muted-foreground">
				<Icon className="h-3.5 w-3.5" />
				<span className="eyebrow">{label}</span>
			</div>
			<p className="mt-1.5 text-[12px] font-medium">{value}</p>
		</section>
	);
}