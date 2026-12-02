import { useEffect, useState } from "react";
import { useAuth } from "lib/AuthContext";
import { STREAM } from "lib/labels";

export const ROLE_STREAM = {
	frontend: "frontend",
	backend: "backend",
	devops: "devops",
	dba: "database",
	qa: "qa",
};

export function useRoleStream() {
	const { user } = useAuth();
	const own = ROLE_STREAM[user?.role] || null;
	const [stream, setStream] = useState(own);
	useEffect(() => setStream(own), [own]);
	return {
		own,
		stream,
		setStream,
		label: stream ? STREAM[stream]?.label || stream : "Все направления",
	};
}
