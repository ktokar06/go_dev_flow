import { useMemo, useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { Plus } from "components/ui/icons";
import { TaskBoard } from "components/board/KanbanBoard";
import { useTaskScope } from "hooks/useTaskScope";
import {
	AssigneeFacepile,
	BoardSearch,
	TeamPicker,
} from "components/tasks/IssueFilters";
import { useRoleStream } from "hooks/useRoleStream";
import StreamToggle from "components/tasks/StreamToggle";
import { useAuth } from "lib/AuthContext";
import { updateRecord } from "lib/records";
import { toast } from "lib/toast";

export const Route = createFileRoute("/_authed/tasks/")({
	head: () => ({ meta: [{ title: "Доска - GoDevFlow" }] }),
	component: BoardPage,
});

function BoardPage() {
	const goCreate = useNavigate();
	const [query, setQuery] = useState("");
	const [people, setPeople] = useState([]);
	const { user } = useAuth();
	const canEdit = Boolean(user);
	const [quick, setQuick] = useState(canEdit ? "" : "mine");
	const { visible, reload, setItems, team, setTeam, teams, myTeam } =
		useTaskScope();

	const assignees = useMemo(
		() => [
			...new Set(
				visible.map((task) => task.assignee_name).filter(Boolean),
			),
		],
		[visible],
	);
	const roleStream = useRoleStream();
	const items = useMemo(
		() =>
			visible.filter(
				(task) =>
					(task.status || "todo") !== "backlog" &&
					(quick === "mine" ||
						!roleStream.stream ||
						task.stream === roleStream.stream) &&
					(!people.length || people.includes(task.assignee_name)) &&
					(quick !== "mine" ||
						task.assignee_name === user?.full_name) &&
					(quick !== "blocked" || task.blocked) &&
					(quick !== "high" ||
						["high", "critical"].includes(task.priority)) &&
					`${task.issue_key || ""} ${task.title}`
						.toLowerCase()
						.includes(query.toLowerCase()),
			),
		[visible, people, quick, query, user, roleStream.stream],
	);

	const move = async (task, status) => {
		if (!canEdit) {
			toast.error("Недостаточно прав для изменения статуса задачи");
			return;
		}
		setItems((list) =>
			list.map((item) =>
				item.id === task.id ? { ...item, status } : item,
			),
		);
		try {
			await updateRecord("Task", task.id, { status });
		} catch (error) {
			toast.error(
				`Статус не изменён: ${error?.message || "ошибка сервера"}`,
			);
		}
		await reload();
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<BoardSearch value={query} onChange={setQuery} />
				<TeamPicker
					team={team}
					teams={teams}
					myTeam={myTeam}
					onChange={setTeam}
				/>
				<StreamToggle
					own={roleStream.own}
					stream={roleStream.stream}
					onChange={roleStream.setStream}
				/>
				<AssigneeFacepile
					members={assignees.map((name) => ({ id: name, name }))}
					value={people}
					onChange={setPeople}
				/>
				{[
					["mine", "Только мои"],
					["high", "Высокий приоритет"],
					["blocked", "Блокеры"],
				].map(([key, label]) => (
					<button
						key={key}
						type="button"
						aria-pressed={quick === key}
						onClick={() => setQuick(quick === key ? "" : key)}
						className="ds-btn ds-btn-subtle"
					>
						{label}
					</button>
				))}
				{canEdit && (
					<button
						type="button"
						onClick={() => goCreate({ to: "/tasks/new" })}
						className="ds-btn ds-btn-primary ml-auto"
					>
						<Plus /> Создать задачу
					</button>
				)}
			</div>
			<TaskBoard items={items} onMove={move} />
		</div>
	);
}