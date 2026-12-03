import { useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { Plus, Users } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import MemberCard from "components/team/MemberCard";
import CheckinDialog from "components/team/CheckinDialog";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { hasPermission, roleLabel } from "lib/roles";

export const Route = createFileRoute("/_authed/team")({
	head: () => ({ meta: [{ title: "Опора - GoDevFlow" }] }),
	component: TeamPage,
});

function Summary({ label, value, tone = "text-foreground" }) {
	return (
		<div className="panel p-3.5">
			<p className="eyebrow">{label}</p>
			<p
				className={`num mt-1.5 text-[22px] font-semibold leading-none ${tone}`}
			>
				{value}
			</p>
		</div>
	);
}

function TeamPage() {
	const [editMember, setEditMember] = useState(null);
	const navigate = useNavigate();
	const [selfCheckinOpen, setSelfCheckinOpen] = useState(false);
	const { user } = useAuth();
	const {
		items: allMembers,
		loading,
		reload,
	} = useCollection("TeamMember", { sort: "name" });
	const seesAll = user?.role === "admin";
	const selfCard = allMembers.find((member) => member.email === user?.email);
	const members =
		seesAll || !selfCard?.team
			? allMembers
			: allMembers.filter((member) => member.team === selfCard.team);

	const avgLoad = members.length
		? Math.round(
				members.reduce((sum, member) => sum + (member.load || 0), 0) /
					members.length,
			)
		: 0;
	const overloaded = members.filter(
		(member) => (member.load || 0) > 100,
	).length;
	const available = members.filter(
		(member) => member.state === "available",
	).length;
	const troubled = members.filter((member) => member.note).length;
	const self = members.find(
		(member) =>
			member.email === user?.email || member.name === user?.full_name,
	);
	const canManageTeam = hasPermission(user, "manage_team");

	return (
		<div className="space-y-5">
			<PageHeader
				eyebrow="Трекинг команды"
				title="Опора"
				description={
					seesAll
						? "Все команды компании: загрузка, прогресс и трудности."
						: `Ваша команда${selfCard?.team ? ` «${selfCard.team}»` : ""}: загрузка, прогресс по задачам и трудности.`
				}
			>
				<ActionButton
					onClick={() => navigate({ to: "/team/new" })}
					disabled={!canManageTeam}
				>
					<Plus className="h-3.5 w-3.5" />
					Добавить участника
				</ActionButton>
			</PageHeader>

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<Summary
					label="Средняя загрузка"
					value={`${avgLoad}%`}
					tone={
						avgLoad > 90 ? "status-danger-text" : "text-foreground"
					}
				/>
				<Summary
					label="Перегружены"
					value={overloaded}
					tone={overloaded ? "status-danger-text" : "text-foreground"}
				/>
				<Summary label="Свободны" value={available} />
				<Summary
					label="Сообщили о трудностях"
					value={troubled}
					tone={troubled ? "status-warning-text" : "text-foreground"}
				/>
			</div>

			{self && (
				<section className="panel overflow-hidden border-accent/25">
					<div className="flex flex-wrap items-start justify-between gap-4 bg-accent/[0.06] p-4">
						<div>
							<p className="eyebrow text-accent">
								Мой профиль · {roleLabel(user?.role)}
							</p>
							<h2 className="mt-1 text-[17px] font-semibold">
								{self.name}
							</h2>
							<p className="mt-1 text-[11.5px] text-muted-foreground">
								{self.role} · {self.email}
							</p>
						</div>
						<ActionButton onClick={() => setSelfCheckinOpen(true)}>
							Сегодняшний чек-ин
						</ActionButton>
					</div>
					<div className="grid gap-3 p-4 sm:grid-cols-3">
						<div>
							<p className="eyebrow">Состояние</p>
							<p className="mt-1 text-[12px]">
								{self.note || "Комментарий пока не добавлен"}
							</p>
						</div>
						<div>
							<p className="eyebrow">Оценка дня</p>
							<p className="num mt-1 text-[18px] font-semibold">
								{self.daily_rating
									? `${self.daily_rating}/5`
									: "-"}
							</p>
						</div>
						<div>
							<p className="eyebrow">Комментарий сегодня</p>
							<p className="mt-1 text-[12px] text-muted-foreground">
								{self.daily_comment ||
									"Расскажите, как проходит день"}
							</p>
						</div>
					</div>
				</section>
			)}

			{loading ? (
				<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
					{[0, 1, 2, 3, 4, 5].map((key) => (
						<div
							key={key}
							className="h-56 animate-pulse rounded-2xl bg-muted/60"
						/>
					))}
				</div>
			) : members.length === 0 ? (
				<EmptyState
					icon={Users}
					title="Команда пуста"
					hint="Добавьте участников, чтобы отслеживать загрузку и прогресс."
				/>
			) : (
				<div className="space-y-6">
					{groupByTeam(members, self?.team).map((group) => (
						<section
							key={group.team}
							aria-labelledby={`team-${group.team}`}
							className="space-y-3"
						>
							<header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
								<h2
									id={`team-${group.team}`}
									className="text-[16px] font-semibold"
								>
									{group.team}
									{group.team === self?.team
										? " · моя команда"
										: ""}
								</h2>
								<span className="text-[13px] text-[var(--ds-text-subtle)]">
									{group.lead ? `Лид: ${group.lead}` : ""} ·{" "}
									{group.members.length} чел. ·{" "}
									{summary(group.members)}
								</span>
							</header>
							<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
								{group.members.map((member) => (
									<MemberCard
										key={member.id}
										member={member}
										onEdit={
											canManageTeam
												? setEditMember
												: undefined
										}
									/>
								))}
							</div>
						</section>
					))}
				</div>
			)}

			<CheckinDialog
				member={editMember}
				open={Boolean(editMember)}
				onOpenChange={(value) => !value && setEditMember(null)}
				onSaved={reload}
			/>
			<CheckinDialog
				member={self}
				open={selfCheckinOpen}
				onOpenChange={setSelfCheckinOpen}
				onSaved={reload}
			/>
		</div>
	);
}

const ROLE_ORDER = [
	"Team Lead",
	"DevOps Lead",
	"Backend Engineer",
	"Frontend Engineer",
	"QA Engineer",
	"DevOps Engineer",
];
const TEAM_ORDER = ["Платежи", "Кредиты", "Карты", "Онбординг", "Платформа"];

function groupByTeam(members, myTeam) {
	const map = new Map();
	members.forEach((member) => {
		const key = member.team || "Без команды";
		map.set(key, [...(map.get(key) || []), member]);
	});
	const rank = (team) =>
		team === myTeam
			? -1
			: TEAM_ORDER.includes(team)
				? TEAM_ORDER.indexOf(team)
				: 99;
	return [...map.entries()]
		.sort(([a], [b]) => rank(a) - rank(b))
		.map(([team, list]) => ({
			team,
			lead:
				list.find((m) => /Lead/.test(m.role || ""))?.name ||
				list[0]?.team_lead,
			members: [...list].sort(
				(a, b) =>
					(ROLE_ORDER.indexOf(a.role) + 1 || 99) -
					(ROLE_ORDER.indexOf(b.role) + 1 || 99),
			),
		}));
}

function summary(list) {
	const count = (re) => list.filter((m) => re.test(m.role || "")).length;
	const parts = [
		["back", /Backend/],
		["front", /Frontend/],
		["QA", /QA/],
		["DevOps", /DevOps/],
		["HR", /HR/],
	]
		.map(([label, re]) => [label, count(re)])
		.filter(([, n]) => n);
	return parts.map(([label, n]) => `${n} ${label}`).join(", ");
}