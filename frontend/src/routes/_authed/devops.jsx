import { defineRoute as createFileRoute } from "lib/navigation";
import DirectionPage from "components/directions/DirectionPage";

export const Route = createFileRoute("/_authed/devops")({
	head: () => ({ meta: [{ title: "DevOps — GoDevFlow" }] }),
	component: () => <DirectionPage direction="devops" />,
});
