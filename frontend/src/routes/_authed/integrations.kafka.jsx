import { defineRoute as createFileRoute } from "lib/navigation";
import { IntegrationsPage } from "routes/_authed/integrations";

export const Route = createFileRoute("/_authed/integrations/kafka")({
	head: () => ({ meta: [{ title: "Kafka — GoDevFlow" }] }),
	component: () => <IntegrationsPage initialSource="kafka" />,
});
