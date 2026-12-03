import { useEffect, useState } from "react";
import { useAuth } from "lib/AuthContext";
import { STREAM } from "lib/labels";
import { availableStreams } from "lib/roles";

export const ROLE_STREAM = {
	frontend: "frontend",
	backend: "backend",
	devops: "devops",
	dba: "database",
	qa: "qa",
};

export function useRoleStream() {
	const { user } = useAuth();
	const streams = availableStreams(user);
	const own = streams.length === 1 ? streams[0] : null;
	const [stream, setStream] = useState(own);
	useEffect(() => setStream(own), [own]);
	return {
		own,
		stream,
		setStream,
		label: stream ? STREAM[stream]?.label || stream : "Все направления",
	};
}