import { Link, defineRoute as createFileRoute } from "lib/navigation";
import FeaturePlaceholder from "components/common/FeaturePlaceholder";

export const Route = createFileRoute("/_authed/integrations_/$eventId")({
	head: () => ({ meta: [{ title: "Событие интеграции — GoDevFlow" }] }),
	component: () => <div className="space-y-4">
		<Link to="/integrations" className="ds-btn ds-btn-subtle">← Интеграции</Link>
		<FeaturePlaceholder title="Событие интеграции" description="Интеграции временно недоступны." />
	</div>,
});
