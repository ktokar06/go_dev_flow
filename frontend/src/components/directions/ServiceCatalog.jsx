import { Avatar } from "components/workitem/IssueBits";

const SERVICE_STATUS = {
	healthy: ["chip-ok", "Работает"],
	degraded: ["chip-warn", "Деградация"],
	down: ["chip-risk", "Недоступен"],
	failed: ["chip-risk", "Упал"],
	released: ["chip-ok", "В релизе"],
	in_review: ["chip-info", "На ревью"],
	in_progress: ["chip-idle", "В разработке"],
};

const COLUMNS = {
	service: [
		["Сервис", (s) => s.name],
		["Эндпоинты", (s) => (s.meta?.endpoints || []).join(", ")],
		["p95", (s) => (s.meta?.p95_ms ? `${s.meta.p95_ms} мс` : "-")],
		["RPS", (s) => s.meta?.rps ?? "-"],
	],
	screen: [
		["Экран", (s) => s.name],
		["Маршрут", (s) => s.meta?.route],
		["Доступность", (s) => s.meta?.a11y || "-"],
		[
			"LCP",
			(s) =>
				s.meta?.lcp_ms ? `${(s.meta.lcp_ms / 1000).toFixed(1)} с` : "-",
		],
	],
	environment: [
		["Окружение", (s) => s.name],
		["Кластер", (s) => s.meta?.k8s],
		["Подов", (s) => s.meta?.pods ?? "-"],
		["CPU", (s) => s.meta?.cpu || "-"],
	],
	pipeline: [
		["Pipeline", (s) => s.name],
		["Этапы", (s) => (s.meta?.stages || []).join(" → ")],
		["Среднее время", (s) => s.meta?.avg || "-"],
		["Сборка", (s) => s.version],
	],
	database: [
		["База", (s) => s.name],
		["Размер", (s) => (s.meta?.size_gb ? `${s.meta.size_gb} ГБ` : "-")],
		["Подключений", (s) => s.meta?.connections ?? "-"],
		["Медленные запросы", (s) => s.meta?.slow_queries ?? "-"],
	],
};

export default function ServiceCatalog({ items, kind }) {
	const columns = COLUMNS[kind] || COLUMNS.service;
	if (!items.length)
		return (
			<p className="py-4 text-[14px] text-[var(--ds-text-subtle)]">
				Записей нет.
			</p>
		);
	return (
		<div className="jira-table-wrap scroll-thin">
			<div
				role="grid"
				className="jira-table"
				style={{
					"--cols": `minmax(200px,1.4fr) minmax(200px,2fr) 120px 120px 170px 180px 130px`,
				}}
			>
				<div role="row" className="jira-tr jira-thead">
					{[
						...columns.map(([label]) => label),
						"Команда",
						"Ответственный",
						"Статус",
					].map((label) => (
						<div
							key={label}
							role="columnheader"
							className="jira-th"
						>
							{label}
						</div>
					))}
				</div>
				{items.map((item) => {
					const [chip, label] = SERVICE_STATUS[item.status] || [
						"chip-idle",
						item.status,
					];
					return (
						<div key={item.id} role="row" className="jira-tr">
							{columns.map(([title, get], index) => (
								<div
									key={title}
									role="gridcell"
									className={`jira-td ${index === 0 ? "jira-td-title font-medium" : "text-[13px] text-[var(--ds-text-subtle)]"}`}
									title={
										index === 0
											? item.description
											: undefined
									}
								>
									<span className="truncate">
										{get(item) ?? "-"}
									</span>
								</div>
							))}
							<div
								role="gridcell"
								className="jira-td text-[13px]"
							>
								{item.team || "-"}
							</div>
							<div
								role="gridcell"
								className="jira-td gap-2 text-[13px]"
							>
								<Avatar name={item.owner_name} size={22} />
								<span className="truncate">
									{item.owner_name || "-"}
								</span>
							</div>
							<div role="gridcell" className="jira-td">
								<span className={chip}>{label}</span>
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
}