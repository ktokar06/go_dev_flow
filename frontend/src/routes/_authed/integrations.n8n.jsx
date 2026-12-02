import { defineRoute as createFileRoute } from "lib/navigation";
import { IntegrationsPage } from "routes/_authed/integrations";

export const Route = createFileRoute("/_authed/integrations/n8n")({
	head: () => ({ meta: [{ title: "n8n — GoDevFlow" }] }),
	component: () => <IntegrationsPage initialSource="n8n" />,
});
