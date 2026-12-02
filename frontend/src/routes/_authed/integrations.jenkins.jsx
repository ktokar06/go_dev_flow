import { defineRoute as createFileRoute } from "lib/navigation";
import { IntegrationsPage } from "routes/_authed/integrations";

export const Route = createFileRoute("/_authed/integrations/jenkins")({
	head: () => ({ meta: [{ title: "Jenkins — GoDevFlow" }] }),
	component: () => <IntegrationsPage initialSource="jenkins" />,
});
