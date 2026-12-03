import { useMemo } from "react";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";

const ALL_TEAMS_ROLES = ["admin"];
const PICK_TEAM_ROLES = ["devops"];

export function useMyTeam() {
	const { user } = useAuth();
	const members = useCollection("TeamMember", { sort: "name" });
	return useMemo(() => {
		const me =
			members.items.find(
				(member) => member.email && member.email === user?.email,
			) || null;
		const allTeams = ALL_TEAMS_ROLES.includes(user?.role) || !me?.team;
		const team = allTeams ? null : me.team;
		const teammates = team
			? members.items.filter((member) => member.team === team)
			: members.items;
		const names = new Set(teammates.map((member) => member.name));
		const everyTeam = [
			...new Set(
				members.items.map((member) => member.team).filter(Boolean),
			),
		].sort();
		const teams =
			allTeams || PICK_TEAM_ROLES.includes(user?.role)
				? everyTeam
				: [team];
		return {
			me,
			team,
			teams,
			teammates,
			names,
			allTeams,
			loading: members.loading,
			members: members.items,
		};
	}, [members.items, members.loading, user?.email, user?.role]);
}