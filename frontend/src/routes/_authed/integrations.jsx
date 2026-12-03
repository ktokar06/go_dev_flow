import {
	Link,
	Outlet,
	defineRoute as createFileRoute,
	useRouterState,
} from "lib/navigation";
import PageHeader from "components/common/PageHeader";
import { DataBoundary } from "components/common/States";
import { useEffect, useState } from "react";
import IntegrationWorkspace from "components/integrations/IntegrationWorkspace";
import { INTEGRATIONS, getIntegrationConfig } from "lib/integration-config";
import { useAuth } from "lib/AuthContext";
import { integrationSources } from "lib/roles";

export const Route = createFileRoute("/_authed/integrations")({
	head: () => ({ meta: [{ title: "Интеграции - GoDevFlow" }] }),
	component: IntegrationsLayout,
});

function IntegrationsLayout() {
	const pathname = useRouterState({
		select: (state) => state.location.pathname,
	});
	const isIndex = pathname.replace(/\/$/, "") === "/integrations";
	const { user } = useAuth();
	const [items, setItems] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [revision, setRevision] = useState(0);
	useEffect(() => {
		if (!isIndex) return;
		let active = true;
		setLoading(true);
		getIntegrationConfig()
			.then((result) => {
				if (active) {
					setItems(result);
					setError(null);
				}
			})
			.catch((reason) => {
				if (active) setError(reason);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [user.workspace?.id, revision, isIndex]);
	if (!isIndex) return <Outlet />;
	return (
		<div className="space-y-4">
			<PageHeader
				eyebrow="Система"
				title="Интеграции"
				description="Выберите сервис для настройки подключения и работы с событиями."
			/>
			<DataBoundary
				loading={loading}
				error={error}
				onRetry={() => setRevision((value) => value + 1)}
			>
				<ul className="gdf-list">
					{items
						.filter((item) => item.permissions?.read)
						.map(({ integration_key: key }) => (
							<li key={key}>
								<Link
									to={`/integrations/${key}`}
									className="block min-w-0 flex-1"
								>
									<span className="gdf-list-title">
										{INTEGRATIONS[key].name}
									</span>
									<p className="gdf-list-meta">
										{INTEGRATIONS[key].description}
									</p>
								</Link>
							</li>
						))}
				</ul>
				{!items.length && (
					<p className="text-sm text-muted-foreground">
						Для назначенной роли интеграции пока недоступны. Нужный
						доступ можно запросить в разделе «Запросы».
					</p>
				)}
			</DataBoundary>
		</div>
	);
}

export function IntegrationsPage({
	initialSource,
	embedded = false,
	projectId,
	projectName,
} = {}) {
	const { user } = useAuth();
	const allowed = integrationSources(user);
	const source = initialSource || allowed[0];
	const [configs, setConfigs] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [revision, setRevision] = useState(0);
	const config = configs.find((item) => item.integration_key === source);
	useEffect(() => {
		let active = true;
		setLoading(true);
		getIntegrationConfig()
			.then((items) => {
				if (active) {
					setConfigs(items);
					setError(null);
				}
			})
			.catch((reason) => {
				if (active) setError(reason);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [revision, user.workspace?.id]);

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
			{!embedded && (
				<Link
					to="/integrations"
					className="inline-flex min-h-10 items-center text-sm text-muted-foreground hover:underline"
				>
					← Все интеграции
				</Link>
			)}
			<DataBoundary
				loading={loading}
				error={error}
				onRetry={() => setRevision((value) => value + 1)}
			>
				{config?.permissions?.read ? (
					<IntegrationWorkspace
						key={`${user.workspace?.id}:${source}`}
						source={source}
						config={config}
						projectId={projectId}
						projectName={projectName}
						onSaved={() => setRevision((value) => value + 1)}
					/>
				) : (
					<p>
						Доступ пока не назначен.{" "}
						<Link
							to="/requests/new"
							search={{ integration: source }}
							className="underline"
						>
							Написать запрос
						</Link>
					</p>
				)}
			</DataBoundary>
		</div>
	);
}