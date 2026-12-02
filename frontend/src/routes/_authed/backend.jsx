import { defineRoute as createFileRoute } from "lib/navigation";
import DirectionPage from "components/directions/DirectionPage";

export const Route = createFileRoute("/_authed/backend")({
	head: () => ({ meta: [{ title: "Backend — GoDevFlow" }] }),
	component: () => <DirectionPage direction="backend" />,
});
