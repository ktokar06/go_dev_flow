import { releaseChecks } from "lib/release-checks";
import { Bug, Gauge, ListChecks, Rocket } from "components/ui/icons";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { availableStreams } from "lib/roles";
import { relativeTime, formatDate, formatNumber } from "lib/format";

const CLOSED = ["resolved", "closed"];
const ACTIVE_RELEASE = ["blocked", "ready", "in_qa", "planning"];
const IN_FLIGHT = ["in_progress", "review", "testing"];

export function useOverviewData() {
	const { user } = useAuth();
	const releases = useCollection("Release", { sort: "-created_date" });
	const tasks = useCollection("Task");
	const defects = useCollection("Defect");
	const members = useCollection("TeamMember", { sort: "-load" });
	const events = useCollection("IntegrationEvent", {
		sort: "-occurred_at",
		enabled: false,
	});
	const meetings = useCollection("Meeting", { sort: "date" });
	const me = members.items.find((member) => member.email === user?.email);
	const seesAll = user?.role === "admin" || !me?.team;
	const teamNames = new Set(
		members.items
			.filter((member) => seesAll || member.team === me.team)
			.map((member) => member.name),
	);
	const streams = availableStreams(user);
	const scoped = (list, field = "assignee_name") =>
		seesAll
			? list
			: list.filter(
					(item) =>
						teamNames.has(item[field]) ||
						streams.includes(item.stream),
				);

	const release = releases.items.find((item) =>
		ACTIVE_RELEASE.includes(item.status),
	);
	const checks = releaseChecks(release);
	const failedChecks = checks.filter((check) => check.status === "failed");
	const openDefects = scoped(defects.items).filter(
		(defect) => !CLOSED.includes(defect.status),
	);
	const blockers = openDefects.filter(
		(defect) => defect.severity === "blocker",
	).length;
	const myTasks = scoped(tasks.items);
	const inFlightTasks = myTasks.filter((task) =>
		IN_FLIGHT.includes(task.status),
	);
	const team = seesAll
		? members.items
		: members.items.filter((member) => member.team === me.team);
	const avgLoad = team.length
		? Math.round(
				team.reduce(
					(sum, member) => sum + (Number(member.load) || 0),
					0,
				) / team.length,
			)
		: 0;
	const overloaded = team.filter((member) => (member.load || 0) > 100).length;

	const pipeline = checks.slice(0, 4).map((check, index) => ({
		key: `check-${index}`,
		label: check.label,
		detail: check.detail,
		state:
			check.status === "passed"
				? "done"
				: check.status === "failed"
					? "blocked"
					: "pending",
	}));
	if (release)
		pipeline.push({
			key: "prod",
			label: "Production",
			detail:
				release.status === "deployed" ? "Выкачен" : "Ожидает выката",
			state: release.status === "deployed" ? "done" : "pending",
		});

	const releaseSteps = checks.map((check, index) => ({
		id: `gate-${index}`,
		label: check.label,
		detail: check.detail,
		status: check.status || "unknown",
	}));
	const feed = events.items
		.filter(
			(event) =>
				seesAll ||
				!streams.length ||
				!event.payload?.stream ||
				streams.includes(event.payload.stream),
		)
		.slice(0, 5)
		.map((event) => ({
			id: event.id,
			source: event.source,
			status: event.status,
			message: event.message,
			time: relativeTime(event.occurred_at),
		}));

	const kpis = [
		{
			id: "readiness",
			icon: Rocket,
			label: "Готовность релиза",
			value: release ? `${formatNumber(release.readiness)}%` : "-",
			hint: release
				? `${release.version} · цель ${release.target_date ? formatDate(release.target_date, "d MMMM") : "не задана"}`
				: "Активных релизов нет",
			trend:
				release && checks.length
					? `Пройдено: ${checks.filter((check) => check.status === "passed").length}/${checks.length}`
					: "",
			tone: failedChecks.length ? "risk" : "neutral",
		},
		{
			id: "tasks",
			icon: ListChecks,
			label: "Задачи в работе",
			value: formatNumber(inFlightTasks.length),
			hint: `из ${formatNumber(myTasks.length)} в портфеле`,
			trend: `${formatNumber(myTasks.filter((task) => task.blocked).length)} блок.`,
			tone: myTasks.some((task) => task.blocked) ? "warn" : "neutral",
		},
		{
			id: "defects",
			icon: Bug,
			label: "Открытые дефекты",
			value: formatNumber(openDefects.length),
			hint: blockers
				? `Блокирующих: ${formatNumber(blockers)}`
				: "Блокеров нет",
			trend: "",
			tone: blockers ? "risk" : "ok",
		},
		{
			id: "load",
			icon: Gauge,
			label: "Загрузка команды",
			value: team.length ? `${formatNumber(avgLoad)}%` : "-",
			hint: overloaded
				? `Перегружено: ${formatNumber(overloaded)}`
				: team.length
					? "Все в пределах нормы"
					: "В команде пока никого нет",
			trend: `${formatNumber(team.length)} чел.`,
			tone: overloaded ? "warn" : "neutral",
		},
	];

	return {
		collections: { releases, tasks, defects, members, events, meetings },
		release,
		checks,
		failedChecks,
		openDefects,
		inFlightTasks,
		team,
		overloaded,
		pipeline,
		releaseSteps,
		feed,
		kpis,
		kpiLoading:
			releases.loading ||
			tasks.loading ||
			defects.loading ||
			members.loading,
		kpiError:
			releases.error || tasks.error || defects.error || members.error,
	};
}