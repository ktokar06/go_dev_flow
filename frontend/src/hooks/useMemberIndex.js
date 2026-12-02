import { useEffect, useState } from "react";
import { entities } from "api/client";
import { asItems } from "lib/format";

let pending = null;

function loadTeam() {
	if (!pending) {
		pending = entities.TeamMember.list("name", 300)
			.then(asItems)
			.catch(() => {
				pending = null;
				return [];
			});
	}
	return pending;
}

export function useMemberIndex() {
	const [index, setIndex] = useState({});

	useEffect(() => {
		let alive = true;
		loadTeam().then((items) => {
			if (!alive) return;
			const map = {};
			items.forEach((member) => {
				if (member.name) map[member.name.trim().toLowerCase()] = member;
			});
			setIndex(map);
		});
		return () => {
			alive = false;
		};
	}, []);

	return index;
}

export const memberByName = (index, name) =>
	name ? index[String(name).trim().toLowerCase()] || null : null;
