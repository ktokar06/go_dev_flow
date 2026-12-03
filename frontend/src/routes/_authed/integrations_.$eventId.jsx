import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { useCollection } from "hooks/useCollection";
import { DataBoundary } from "components/common/States";

export const Route = createFileRoute("/_authed/integrations_/$eventId")({
	head: () => ({ meta: [{ title: "Событие интеграции - GoDevFlow" }] }),
	component: EventPage,
});

function EventPage() {
	const { eventId } = Route.useParams();
	const data = useCollection("IntegrationEvent", { id: eventId });
	const event = data.items[0];
	return (
		<div className="space-y-4">
			<Link to="/integrations" className="ds-btn ds-btn-subtle">
				← Интеграции
			</Link>
			<DataBoundary
				loading={data.loading}
				error={data.error}
				onRetry={data.reload}
			>
				{event && (
					<article className="panel space-y-3">
						<h1 className="text-xl font-semibold">
							Событие {event.source}
						</h1>
						<p>
							{event.type} · {event.status}
						</p>
						<p>{event.message}</p>
						<p>
							{event.occurred_at &&
								new Date(event.occurred_at).toLocaleString(
									"ru-RU",
								)}
						</p>
					</article>
				)}
			</DataBoundary>
		</div>
	);
}