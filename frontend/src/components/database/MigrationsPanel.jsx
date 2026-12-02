import { useState } from "react";
import { toast } from "lib/toast";
import { DataBoundary } from "components/common/States";
import ServiceCatalog from "components/directions/ServiceCatalog";
import { Avatar } from "components/workitem/IssueBits";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { updateRecord } from "lib/records";
import { formatDate } from "lib/format";

const STATUS = {
	applied: ["chip-ok", "Применена"],
	running: ["chip-info", "Выполняется"],
	pending: ["chip-idle", "Ожидает"],
	failed: ["chip-risk", "Ошибка"],
	rolled_back: ["chip-warn", "Откачена"],
};

export function MigrationsPanel() {
	const { user } = useAuth();
	const migrations = useCollection("DbMigration", { sort: "version" });
	const [open, setOpen] = useState(null);
	const canManage = ["admin", "dba", "team_lead"].includes(user?.role);

	const setStatus = async (item, status) => {
		const patch = {
			status,
			applied_at: status === "applied" ? new Date().toISOString() : item.applied_at,
		};
		const previous = migrations.items;
		migrations.setItems((items) =>
			items.map((m) => (m.id === item.id ? { ...m, ...patch } : m)),
		);
		try {
			await updateRecord("DbMigration", item.id, patch);
			toast.success(`${item.version}: ${STATUS[status][1].toLowerCase()}`);
		} catch (error) {
			migrations.setItems(previous);
			toast.error(`Не сохранено: ${error?.message || "ошибка сервера"}`);
		}
	};

	return (
		<DataBoundary
			loading={migrations.loading}
			error={migrations.error}
			onRetry={migrations.retry}
			errorTitle="Миграции не загрузились"
			empty={!migrations.items.length}
			emptyState={<p className="text-[14px] text-[var(--ds-text-subtle)]">Миграций нет.</p>}
		>
			<ul className="jira-rows divide-y overflow-hidden">
				{migrations.items.map((item) => {
					const [chip, label] = STATUS[item.status] || STATUS.pending;
					const expanded = open === item.id;
					return (
						<li key={item.id}>
							<div className="flex flex-wrap items-center gap-3 px-4 py-3">
								<button
									type="button"
									aria-expanded={expanded}
									onClick={() => setOpen(expanded ? null : item.id)}
									className="flex min-w-0 flex-1 items-center gap-3 text-left"
								>
									<span className="num shrink-0 text-[13px] text-[var(--ds-link)]">
										{item.version}
									</span>
									<span className="truncate text-[14px]">{item.title}</span>
								</button>
								<span className="flex items-center gap-2 text-[13px] text-[var(--ds-text-subtle)]">
									<Avatar name={item.author_name} size={22} />
									{item.author_name}
								</span>
								<span className="num w-28 text-right text-[12px] text-[var(--ds-text-subtle)]">
									{item.applied_at
										? formatDate(item.applied_at, "d MMM, HH:mm")
										: "—"}
								</span>
								<span className={chip}>{label}</span>
								{canManage && item.status === "pending" && (
									<button
										type="button"
										onClick={() => setStatus(item, "applied")}
										className="ds-btn ds-btn-primary h-7 px-2 text-[13px]"
									>
										Применить
									</button>
								)}
								{canManage && item.status === "failed" && (
									<button
										type="button"
										onClick={() => setStatus(item, "rolled_back")}
										className="ds-btn ds-btn-default h-7 px-2 text-[13px]"
									>
										Откатить
									</button>
								)}
							</div>
							{expanded && (
								<div className="grid gap-3 border-t px-4 py-3 md:grid-cols-2">
									<div>
										<p className="gdf-field-label">UP</p>
										<pre className="num whitespace-pre-wrap rounded-[4px] bg-[var(--ds-bg-neutral)] p-2 text-[12px]">
											{item.sql_up || "—"}
										</pre>
									</div>
									<div>
										<p className="gdf-field-label">DOWN</p>
										<pre className="num whitespace-pre-wrap rounded-[4px] bg-[var(--ds-bg-neutral)] p-2 text-[12px]">
											{item.sql_down || "—"}
										</pre>
									</div>
									{item.duration_ms != null && (
										<p className="text-[12px] text-[var(--ds-text-subtle)] md:col-span-2">
											Длительность: {item.duration_ms} мс
										</p>
									)}
								</div>
							)}
						</li>
					);
				})}
			</ul>
		</DataBoundary>
	);
}

export function InstancesPanel() {
	const services = useCollection("Service", { sort: "name" });
	return (
		<DataBoundary
			loading={services.loading}
			error={services.error}
			onRetry={services.retry}
			errorTitle="Инстансы не загрузились"
		>
			<ServiceCatalog
				kind="database"
				items={services.items.filter((s) => s.stream === "database")}
			/>
		</DataBoundary>
	);
}
