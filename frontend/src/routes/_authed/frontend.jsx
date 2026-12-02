import { defineRoute as createFileRoute } from "lib/navigation";
import DirectionPage from "components/directions/DirectionPage";

export const Route = createFileRoute("/_authed/frontend")({
	head: () => ({ meta: [{ title: "Frontend — GoDevFlow" }] }),
	component: () => <DirectionPage direction="frontend" />,
});
