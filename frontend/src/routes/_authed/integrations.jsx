import { Link, Outlet, defineRoute as createFileRoute, useRouterState } from "lib/navigation";
import PageHeader from "components/common/PageHeader";
import { DevelopmentOverlay } from "components/common/States";
import ConnectorPanel from "components/integrations/ConnectorPanel";
import EventFeed from "components/integrations/EventFeed";
import { INTEGRATIONS } from "lib/integration-config";
import { useAuth } from "lib/AuthContext";
import { integrationSources } from "lib/roles";
import { Workflow } from "components/ui/icons";

export const Route = createFileRoute("/_authed/integrations")({
	head: () => ({ meta: [{ title: "Интеграции — GoDevFlow" }] }),
	component: IntegrationsLayout,
});

const MANAGERS = ["admin", "devops", "team_lead"];

function IntegrationsLayout() {
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const { user } = useAuth();
	if (pathname.replace(/\/$/, "") !== "/integrations") return <Outlet />;
	return (
		<DevelopmentOverlay icon={Workflow} description="Раздел «Интеграции» временно недоступен.">
		<div className="space-y-4">
			<PageHeader
				eyebrow="Система"
				title="Интеграции"
				description="Выберите сервис для настройки подключения и работы с событиями."
			/>
			<ul className="gdf-list">
				{integrationSources(user).map((key) => (
					<li key={key}>
						<Link to={`/integrations/${key}`} className="block min-w-0 flex-1">
							<span className="gdf-list-title">{INTEGRATIONS[key].name}</span>
							<p className="gdf-list-meta">{INTEGRATIONS[key].description}</p>
						</Link>
					</li>
				))}
			</ul>
		</div>
		</DevelopmentOverlay>
	);
}

export function IntegrationsPage({ initialSource } = {}) {
	const { user } = useAuth();
	const allowed = integrationSources(user);
	const source = initialSource && allowed.includes(initialSource) ? initialSource : allowed[0];

	if (!source)
		return (
			<PageHeader
				eyebrow="Система"
				title="Интеграции"
				description="Для вашей роли интеграции недоступны."
			/>
		);

	return (
		<div className="integrations-page space-y-8">
			<Link
				to="/integrations"
				className="inline-flex min-h-10 items-center text-sm text-muted-foreground hover:underline"
			>
				← Все интеграции
			</Link>
			<DevelopmentOverlay icon={Workflow} description={`Интеграция ${INTEGRATIONS[source].name} временно недоступна.`}>
			<div className="space-y-8">
			<PageHeader
				eyebrow="Интеграции"
				title={INTEGRATIONS[source].name}
				description={INTEGRATIONS[source].description}
			/>
			<div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
					<ConnectorPanel
						key={source}
						integrationKey={source}
						canManage={MANAGERS.includes(user?.role)}
					/>
				<section className="panel" aria-labelledby="feed-title">
					<h2 id="feed-title" className="text-[16px] font-semibold">
						События {INTEGRATIONS[source].name}
					</h2>
					<div className="mt-3">
							<EventFeed
								events={[]}
								empty="Событий пока нет. Они появятся после действий или входящих вебхуков."
							/>
					</div>
				</section>
			</div>
			</div>
			</DevelopmentOverlay>
		</div>
	);
}
