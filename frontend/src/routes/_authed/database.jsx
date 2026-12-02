import { useEffect, useMemo, useState } from "react";
import { defineRoute as createFileRoute } from "lib/navigation";
import { Database, KeyRound, Layers, Network, Rows3, Table2 } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import QueryPanel from "components/database/QueryPanel";
import SchemaPanel from "components/database/SchemaPanel";
import DataGrid from "components/database/DataGrid";
import ErDiagram from "components/database/ErDiagram";
import { entities } from "api/client";
import { TABLES, ENTITY_INDEX, RELATIONS, RELATIONAL_TABLES, DOCUMENT_TABLES } from "lib/dbSchema";
import { cn } from "lib/utils";
import { InstancesPanel, MigrationsPanel } from "components/database/MigrationsPanel";

export const Route = createFileRoute("/_authed/database")({
	head: () => ({ meta: [{ title: "База данных — GoDevFlow" }] }),
	component: DatabasePage,
});

function useCounts(enabled) {
	const [counts, setCounts] = useState({});
	useEffect(() => {
		if (!enabled) return;
		let alive = true;
		Promise.all(
			TABLES.map(async (table) => {
				try {
					return [table.name, await entities[table.name].count({})];
				} catch {
					return [table.name, null];
				}
			}),
		).then((entries) => {
			if (alive) setCounts(Object.fromEntries(entries));
		});
		return () => {
			alive = false;
		};
	}, [enabled]);
	return counts;
}

function Segmented({ active, onClick, icon: Icon, children }) {
	return (
		<button
			type="button"
			onClick={onClick}
			className={cn(
				"inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11.5px] font-medium transition",
				active
					? "bg-foreground text-background"
					: "text-muted-foreground hover:text-foreground",
			)}
		>
			<Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
			{children}
		</button>
	);
}

function DatabasePage() {
	const [database, setDatabase] = useState("tables");
	const [tab, setTab] = useState("schema");
	const [schemaMode, setSchemaMode] = useState("logical");
	const [selected, setSelected] = useState("Project");
	const counts = useCounts(false);

	const table = ENTITY_INDEX[selected];
	const totalRecords = useMemo(
		() =>
			Object.values(counts).reduce(
				(sum, value) => sum + (typeof value === "number" ? value : 0),
				0,
			),
		[counts],
	);

	return (
		<div className="relative isolate">
		<div inert aria-hidden="true" className="pointer-events-none space-y-5 opacity-30 blur-[2px] select-none">
			<PageHeader
				eyebrow="Система"
				title="База данных"
				description="PostgreSQL платформы: таблицы, связи и данные, миграции и состояние инстансов."
			></PageHeader>

			<div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
				{[
					[
						Database,
						"Реляционных таблиц",
						RELATIONAL_TABLES.length,
						"связаны внешними ключами",
					],
					[Layers, "Таблиц с JSON-полями", DOCUMENT_TABLES.length, "jsonb в PostgreSQL"],
					[
						Rows3,
						"Записей в базе",
						Object.keys(counts).length ? totalRecords : "—",
						"в доступных таблицах",
					],
					[KeyRound, "Связей", RELATIONS.length, "N:1 и N:M по ключам"],
				].map(([Icon, label, value, hint]) => (
					<div key={label} className="panel p-3.5">
						<div className="flex items-center gap-2 text-sm text-muted-foreground">
							<Icon className="h-4 w-4" />
							{label}
						</div>
						<p className="num mt-2 text-xl font-semibold">{value}</p>
						<p className="mt-1 text-xs text-muted-foreground">{hint}</p>
					</div>
				))}
			</div>

			<nav role="tablist" aria-label="Разделы базы данных" className="jira-tabs flex">
				{[
					["tables", "Таблицы"],
					["queries", "Запросы"],
					["migrations", "Миграции"],
					["instances", "Инстансы"],
				].map(([id, label]) => (
					<button
						key={id}
						role="tab"
						type="button"
						aria-selected={database === id}
						id={`database-tab-${id}`}
						aria-controls={`database-panel-${id}`}
						tabIndex={database === id ? 0 : -1}
						onKeyDown={(event) => {
							const tabs = [
								...event.currentTarget.parentElement.querySelectorAll(
									'[role="tab"]',
								),
							];
							const index = tabs.indexOf(event.currentTarget);
							const next = {
								ArrowRight: (index + 1) % tabs.length,
								ArrowLeft: (index - 1 + tabs.length) % tabs.length,
								Home: 0,
								End: tabs.length - 1,
							}[event.key];
							if (next === undefined) return;
							event.preventDefault();
							tabs[next].focus();
							tabs[next].click();
						}}
						onClick={() => setDatabase(id)}
						className={`jira-tab relative ${database === id ? "is-active font-semibold" : ""}`}
					>
						{label}
					</button>
				))}
			</nav>

			<div
				hidden={database !== "queries"}
				role="tabpanel"
				id="database-panel-queries"
				aria-labelledby="database-tab-queries"
			>
				<QueryPanel />
			</div>
			{database !== "queries" && (
				<div
					role="tabpanel"
					id={`database-panel-${database}`}
					aria-labelledby={`database-tab-${database}`}
				>
					{database === "migrations" ? (
						<MigrationsPanel />
					) : database === "instances" ? (
						<InstancesPanel />
					) : (
						<section className="panel min-w-0 p-4">
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div className="min-w-0">
									<h2 className="text-[15px] font-semibold leading-tight">
										{table.label}
									</h2>
									<p className="num text-[10.5px] text-muted-foreground">
										{table.name} · {table.fields.length} полей
									</p>
								</div>
								<div className="flex items-center gap-0.5 rounded-lg border border-border p-0.5">
									<Segmented
										active={tab === "schema"}
										onClick={() => setTab("schema")}
										icon={KeyRound}
									>
										Схема
									</Segmented>
									<Segmented
										active={tab === "data"}
										onClick={() => setTab("data")}
										icon={Rows3}
									>
										Данные
									</Segmented>
									<Segmented
										active={tab === "er"}
										onClick={() => setTab("er")}
										icon={Network}
									>
										ER
									</Segmented>
								</div>
							</div>

							<div className="mt-3">
								{tab === "schema" ? (
									<div className="space-y-3">
										<div className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/40 p-1">
											<Segmented
												active={schemaMode === "conceptual"}
												onClick={() => setSchemaMode("conceptual")}
												icon={Layers}
											>
												Концептуальная
											</Segmented>
											<Segmented
												active={schemaMode === "logical"}
												onClick={() => setSchemaMode("logical")}
												icon={Table2}
											>
												Логическая
											</Segmented>
											<Segmented
												active={schemaMode === "physical"}
												onClick={() => setSchemaMode("physical")}
												icon={Database}
											>
												Физическая
											</Segmented>
										</div>
										{schemaMode === "conceptual" ? (
											<ConceptualSchema table={table} />
										) : schemaMode === "logical" ? (
											<SchemaPanel table={table} count={counts[table.name]} />
										) : (
											<PhysicalSchema
												table={table}
												count={counts[table.name]}
											/>
										)}
									</div>
								) : tab === "data" ? (
									<DataGrid key={table.name} table={table} />
								) : (
									<ErDiagram selected={selected} onSelect={setSelected} />
								)}
							</div>
						</section>
					)}
				</div>
			)}
		</div>
		<section className="absolute inset-0 z-10 flex items-start justify-center px-4 pt-24 sm:pt-36" aria-labelledby="database-development-title">
			<div className="panel w-full max-w-md space-y-3 p-6 text-center shadow-sm">
				<Database aria-hidden="true" className="mx-auto h-6 w-6 text-muted-foreground" />
				<h1 id="database-development-title" className="text-xl font-semibold">Данный функционал в разработке</h1>
				<p className="text-sm text-muted-foreground">Раздел «База данных» временно недоступен.</p>
			</div>
		</section>
		</div>
	);
}

function ConceptualSchema({ table }) {
	return (
		<section className="rounded-xl border border-border/70 bg-card/60 p-4">
			<p className="eyebrow">Концептуальная схема</p>
			<h3 className="mt-1 text-[15px] font-semibold">{table.label}</h3>
			<p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
				Бизнес-сущность {table.label.toLowerCase()} и её роль в платформе. На этом уровне
				показываются основные объекты и связи между ними без технических типов полей.
			</p>
			<div className="mt-4 grid gap-2 sm:grid-cols-3">
				<div className="rounded-lg bg-muted/60 p-3">
					<p className="eyebrow">Сущность</p>
					<p className="mt-1 text-[12px] font-medium">{table.label}</p>
				</div>
				<div className="rounded-lg bg-muted/60 p-3">
					<p className="eyebrow">Идентификатор</p>
					<p className="mt-1 font-mono text-[11px]">{table.keyField || "id"}</p>
				</div>
				<div className="rounded-lg bg-muted/60 p-3">
					<p className="eyebrow">Связи</p>
					<p className="mt-1 text-[12px] font-medium">
						{table.fields.filter((field) => field.fk || field.fkMany).length ||
							"Нет прямых"}
					</p>
				</div>
			</div>
		</section>
	);
}

function PhysicalSchema({ table, count }) {
	return (
		<section className="rounded-xl border border-border/70 bg-card/60 p-4">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div>
					<p className="eyebrow">Физическая схема PostgreSQL</p>
					<h3 className="mt-1 font-mono text-[14px] font-semibold">
						{table.name.toLowerCase()}{" "}
					</h3>
				</div>
				<span className="chip-idle">{count ?? "—"} строк</span>
			</div>
			<div className="mt-3 overflow-hidden rounded-xl border border-border/70">
				<div className="grid grid-cols-[1fr_110px_80px] border-b border-border/70 bg-muted/50 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
					<span>Колонка</span>
					<span>Тип</span>
					<span>Опции</span>
				</div>
				{table.fields.map((field) => (
					<div
						key={field.name}
						className="grid grid-cols-[1fr_110px_80px] items-center border-b border-border/50 px-3 py-2 last:border-b-0"
					>
						<span className="font-mono text-[10.5px]">{field.name}</span>
						<span className="text-[10.5px] text-muted-foreground">
							{field.type === "uuid"
								? "uuid"
								: field.type === "number"
									? "numeric"
									: field.type === "date"
										? "timestamptz"
										: field.type === "array"
											? "jsonb"
											: "text"}
						</span>
						<span className="text-[10px] text-muted-foreground">
							{field.pk
								? "PK"
								: field.fk
									? "FK"
									: field.readOnly
										? "system"
										: "nullable"}
						</span>
					</div>
				))}
			</div>
			<p className="mt-3 text-[10.5px] text-muted-foreground">
				Индексы и ограничения применяются на уровне PostgreSQL для этой таблицы.
			</p>
		</section>
	);
}
