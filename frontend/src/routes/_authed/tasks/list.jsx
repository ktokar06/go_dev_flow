import { useEffect, useMemo, useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { ListChecks, Plus } from "components/ui/icons";
import { toast } from "lib/toast";
import EmptyState from "components/common/EmptyState";
import { updateRecord } from "lib/records";
import { ErrorState, LoadingState } from "components/common/States";
import IssueTable from "components/tasks/IssueTable";
import {
	AssigneeFacepile,
	BoardSearch,
	FilterDropdown,
	GroupDropdown,
	GROUP_BY,
	TeamPicker,
} from "components/tasks/IssueFilters";
import { useMyTeam } from "hooks/useMyTeam";
import { useRoleStream } from "hooks/useRoleStream";
import StreamToggle from "components/tasks/StreamToggle";
import { PRIORITIES, STATUS_CATEGORY } from "components/workitem/IssueBits";
import { useCollection } from "hooks/useCollection";
import { createRecord } from "lib/records";
import { useAuth } from "lib/AuthContext";
import { TASK_TYPE, options } from "lib/labels";

export const Route = createFileRoute("/_authed/tasks/list")({
	head: () => ({ meta: [{ title: "Список задач - GoDevFlow" }] }),
	validateSearch: (search) => ({
		mine: search.mine === 1 || search.mine === "1" ? 1 : undefined,
	}),
	component: TasksList,
});

const toOptions = (map) =>
	Object.entries(map).map(([value, meta]) => ({ value, label: meta.label }));

function TasksList() {
	const goCreate = useNavigate();
	const { user } = useAuth();
	const { mine } = Route.useSearch();
	const setMine = (on) =>
		goCreate({
			to: "/tasks/list",
			search: on ? { mine: 1 } : {},
			replace: true,
		});
	const [query, setQuery] = useState("");
	const [people, setPeople] = useState([]);
	const [filters, setFilters] = useState({});
	const [groupBy, setGroupBy] = useState("none");
	const [savingIds] = useState(() => new Set());
	const tasks = useCollection("Task", { sort: "-created_date" });
	const { items: projects } = useCollection("Project", { sort: "name" });
	const { team: myTeam, teams, members } = useMyTeam();
	const [team, setTeam] = useState("all");
	useEffect(() => {
		if (myTeam) setTeam(myTeam);
	}, [myTeam]);
	const roleStream = useRoleStream();
	const teamNames = useMemo(
		() =>
			team === "all"
				? null
				: new Set(
						members
							.filter((m) => m.team === team)
							.map((m) => m.name),
					),
		[members, team],
	);

	const filterGroups = useMemo(
		() => [
			{
				id: "project",
				label: "Проект",
				options: projects.map((p) => ({ value: p.id, label: p.name })),
			},
			{
				id: "status",
				label: "Статус",
				options: toOptions(STATUS_CATEGORY),
			},
			{
				id: "priority",
				label: "Приоритет",
				options: toOptions(PRIORITIES),
			},
			{ id: "type", label: "Тип", options: options(TASK_TYPE) },
		],
		[projects],
	);

	const has = (list, value) => !list?.length || list.includes(value);
	const filtered = tasks.items.filter((task) => {
		const text =
			`${task.issue_key || ""} ${task.title} ${task.epic || ""}`.toLowerCase();
		return (
			text.includes(query.trim().toLowerCase()) &&
			(mine
				? task.assignee_name === user?.full_name
				: !teamNames || teamNames.has(task.assignee_name)) &&
			(mine || !roleStream.stream || task.stream === roleStream.stream) &&
			(!people.length || people.includes(task.assignee_name)) &&
			has(filters.project, task.project_id) &&
			has(filters.status, task.status) &&
			has(filters.priority, task.priority) &&
			has(filters.type, task.type || task.issue_type)
		);
	});

	const groups = useMemo(() => {
		if (groupBy === "none")
			return [{ key: "all", label: null, items: filtered }];
		const keyOf = {
			status: (t) => t.status || "todo",
			assignee: (t) => t.assignee_name || "",
			priority: (t) => t.priority || "medium",
		}[groupBy];
		const labelOf = {
			status: (k) => STATUS_CATEGORY[k]?.label || k,
			assignee: (k) => k || "Не назначено",
			priority: (k) => PRIORITIES[k]?.label || k,
		}[groupBy];
		const map = new Map();
		filtered.forEach((task) => {
			const key = keyOf(task);
			map.set(key, [...(map.get(key) || []), task]);
		});
		return [...map.entries()].map(([key, items]) => ({
			key,
			label: labelOf(key),
			items,
		}));
	}, [filtered, groupBy]);

	const quickCreate = async (title) => {
		const project =
			projects.find((p) => filters.project?.includes(p.id)) ||
			projects[0];
		try {
			await createRecord("Task", {
				title,
				type: "task",
				status: "todo",
				priority: "medium",
				project_id: project?.id,
				project_name: project?.name || "",
				reporter_name: user?.full_name || user?.email || "",
				...(mine ? { assignee_name: user?.full_name } : {}),
			});
			await tasks.reload();
			toast.success("Задача создана");
		} catch (error) {
			toast.error(
				`Не удалось создать: ${error?.message || "ошибка сервера"}`,
			);
			throw error;
		}
	};

	const toolbar = (
		<>
			<BoardSearch value={query} onChange={setQuery} />
			<button
				type="button"
				aria-pressed={Boolean(mine)}
				onClick={() => setMine(!mine)}
				className="ds-btn ds-btn-subtle"
			>
				Только мои
			</button>
			{!mine && (
				<TeamPicker
					team={team}
					teams={teams}
					myTeam={myTeam}
					onChange={setTeam}
				/>
			)}
			{!mine && (
				<StreamToggle
					own={roleStream.own}
					stream={roleStream.stream}
					onChange={roleStream.setStream}
				/>
			)}
			{!mine && (
				<AssigneeFacepile
					members={
						teamNames
							? members.filter((m) => teamNames.has(m.name))
							: members
					}
					value={people}
					onChange={setPeople}
				/>
			)}
			<FilterDropdown
				groups={filterGroups}
				value={filters}
				onChange={setFilters}
			/>
			<GroupDropdown value={groupBy} onChange={setGroupBy} />
		</>
	);

	const tableProps = {
		members,
		onPatch: async (task, patch) => {
			try {
				await updateRecord("Task", task.id, patch);
				await tasks.reload();
			} catch (error) {
				toast.error(error.message);
				throw error;
			}
		},
		onBulk: async (ids, patch) => {
			const results = [];
			for (const id of ids) {
				try {
					await updateRecord("Task", id, patch);
					results.push({ id, ok: true });
				} catch (error) {
					results.push({ id, ok: false, error: error.message });
				}
			}
			await tasks.reload();
			const failed = results.filter((result) => !result.ok);
			if (failed.length) {
				const message = `Сохранено ${results.length - failed.length} из ${results.length}. ${failed.map((result) => `${result.id}: ${result.error}`).join("; ")}`;
				toast.error(message);
				throw new Error(message);
			}
			toast.success(`Обновлено задач: ${results.length}`);
		},
		onQuickCreate: quickCreate,
		quickCreateHint: mine
			? `Исполнитель новой задачи - ${user?.full_name || "вы"}.`
			: undefined,
		onReload: tasks.retry,
		savingIds,
	};
	const isFiltered =
		query ||
		mine ||
		people.length ||
		Object.values(filters).some((v) => v?.length);

	if (tasks.loading)
		return (
			<div className="pt-2">
				<LoadingState rows={6} label="Загружаем задачи…" />
			</div>
		);
	if (tasks.error)
		return (
			<ErrorState
				title="Не удалось загрузить задачи"
				error={tasks.error}
				onRetry={tasks.retry}
			/>
		);

	return (
		<div className="space-y-4">
			{tasks.items.length === 0 ? (
				<EmptyState
					icon={ListChecks}
					title="Задач пока нет"
					hint="Создайте первую задачу - она появится в списке и на доске."
					action={
						<button
							type="button"
							onClick={() => goCreate({ to: "/tasks/new" })}
							className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold"
						>
							<Plus className="h-4 w-4" /> Новая задача
						</button>
					}
				/>
			) : groupBy === "none" ? (
				<>
					<IssueTable
						tasks={filtered}
						total={tasks.items.length}
						toolbar={toolbar}
						{...tableProps}
					/>
					{filtered.length === 0 && isFiltered && (
						<p className="text-[13px] text-muted-foreground">
							По фильтрам ничего не найдено.{" "}
							<button
								type="button"
								onClick={() => {
									setQuery("");
									setPeople([]);
									setFilters({});
									setMine(false);
								}}
								className="font-medium text-foreground"
							>
								Сбросить фильтры
							</button>
						</p>
					)}
				</>
			) : (
				<>
					<div className="flex flex-wrap items-center gap-2">
						{toolbar}
						<span className="ml-auto text-[13px] text-muted-foreground">
							Группы: {GROUP_BY[groupBy].toLowerCase()}
						</span>
					</div>
					{groups.map((group) => (
						<section
							key={group.key}
							aria-label={group.label}
							className="space-y-2"
						>
							<h2 className="flex items-center gap-2 font-body text-[14px] font-semibold">
								{group.label}
								<span className="num chip-idle">
									{group.items.length}
								</span>
							</h2>
							<IssueTable
								tasks={group.items}
								total={group.items.length}
								toolbar={false}
								{...tableProps}
							/>
						</section>
					))}
				</>
			)}
		</div>
	);
}