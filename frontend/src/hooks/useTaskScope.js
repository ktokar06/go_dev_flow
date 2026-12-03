import { useEffect, useMemo, useState } from "react";
import { useCollection } from "hooks/useCollection";
import { useMyTeam } from "hooks/useMyTeam";

export function useTaskScope() {
	const [projectId, setProjectId] = useState("all");
	const [assignee, setAssignee] = useState("all");
	const { team: myTeam, teams, members, loading: teamLoading } = useMyTeam();
	const [team, setTeam] = useState("all");

	useEffect(() => {
		if (!teamLoading && myTeam) setTeam(myTeam);
	}, [teamLoading, myTeam]);

	const { items: projects } = useCollection("Project", { sort: "name" });

	const filter = useMemo(
		() => (projectId === "all" ? undefined : { project_id: projectId }),
		[projectId],
	);
	const {
		items: tasks,
		loading,
		reload,
		setItems,
	} = useCollection("Task", {
		filter,
		filterKey: projectId,
		sort: "-created_date",
	});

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
	const visible = useMemo(
		() =>
			tasks.filter(
				(task) =>
					(assignee === "all" || task.assignee_name === assignee) &&
					(!teamNames || teamNames.has(task.assignee_name)),
			),
		[tasks, assignee, teamNames],
	);

	return {
		projects,
		members: teamNames
			? members.filter((m) => teamNames.has(m.name))
			: members,
		tasks,
		visible,
		loading,
		reload,
		setItems,
		projectId,
		setProjectId,
		assignee,
		setAssignee,
		team,
		setTeam,
		teams,
		myTeam,
	};
}