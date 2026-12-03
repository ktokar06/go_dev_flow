import { useEffect, useState } from "react";
import { defineRoute as createFileRoute } from "lib/navigation";
import { apiFetch } from "api/client";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import { DataBoundary } from "components/common/States";
import QueryPanel from "components/database/QueryPanel";
import ERDiagram from "components/database/ERDiagram";

export const Route = createFileRoute("/_authed/database")({
	head: () => ({ meta: [{ title: "База данных - GoDevFlow" }] }),
	component: DatabasePage,
});

function DatabasePage() {
	const [entities, setEntities] = useState([]);
	const [entity, setEntity] = useState("projects");
	const [tab, setTab] = useState("schema");
	const [schema, setSchema] = useState(null);
	const [data, setData] = useState(null);
	const [page, setPage] = useState(1);
	const [query, setQuery] = useState("");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [revision, setRevision] = useState(0);

	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError(null);
		const load = async () => {
			const catalog = await apiFetch("/api/database/schema", {
				signal: controller.signal,
			});
			const structure = await apiFetch(
				`/api/database/schema?entity=${entity}`,
				{ signal: controller.signal },
			);
			const records =
				tab === "data"
					? await apiFetch(
							`/api/${entity}?page=${page}&page_size=25`,
							{ signal: controller.signal },
						)
					: null;
			if (controller.signal.aborted) return;
			setEntities(catalog.entities);
			setSchema(structure);
			setData(records);
		};
		load()
			.catch((reason) => {
				if (!controller.signal.aborted) setError(reason);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [entity, tab, page, revision]);

	const columns =
		schema?.fields.filter((field) =>
			data?.items.some((item) => Object.hasOwn(item, field.name)),
		) || [];

	return (
		<div className="space-y-5">
			<PageHeader
				title="База данных"
				description="Структура PostgreSQL и записи вашего рабочего пространства."
			/>
			<div
				role="group"
				aria-label="Разделы базы данных"
				className="flex gap-3 border-b pb-3"
			>
				<ActionButton
					variant={
						["queries", "er"].includes(tab) ? "outline" : "primary"
					}
					onClick={() => setTab("schema")}
				>
					Таблицы
				</ActionButton>
				<ActionButton
					variant={tab === "queries" ? "primary" : "outline"}
					onClick={() => setTab("queries")}
				>
					Запросы
				</ActionButton>
				<ActionButton
					variant={tab === "er" ? "primary" : "outline"}
					onClick={() => setTab("er")}
				>
					ER-схема
				</ActionButton>
			</div>
			{tab === "er" ? (
				<ERDiagram />
			) : tab === "queries" ? (
				<QueryPanel
					executeQuery={({ sql, signal }) =>
						apiFetch("/api/database/query", {
							method: "POST",
							body: { sql },
							signal,
						})
					}
				/>
			) : (
				<>
					<div className="flex flex-wrap gap-3">
						<input
							aria-label="Найти таблицу"
							placeholder="Найти таблицу…"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
						/>
						<ActionButton
							variant="outline"
							disabled={loading}
							onClick={() => setRevision((value) => value + 1)}
						>
							Обновить
						</ActionButton>
					</div>
					<div className="grid items-start gap-5 md:grid-cols-[210px_minmax(0,1fr)]">
						<nav
							aria-label="Таблицы PostgreSQL"
							className="max-h-[65vh] overflow-auto rounded-md border p-2"
						>
							{entities
								.filter((name) =>
									name.includes(
										query
											.toLowerCase()
											.replaceAll("_", "-"),
									),
								)
								.map((name) => (
									<button
										key={name}
										type="button"
										aria-current={
											entity === name ? "page" : undefined
										}
										className={`block w-full break-all px-3 py-2 text-left text-sm ${entity === name ? "font-semibold" : "text-muted-foreground"}`}
										onClick={() => {
											setEntity(name);
											setPage(1);
										}}
									>
										{name.replaceAll("-", "_")}
									</button>
								))}
						</nav>
						<section className="min-w-0 space-y-4">
							<div className="flex flex-wrap items-center justify-between gap-3">
								<h2 className="text-lg font-semibold">
									{entity.replaceAll("-", "_")}
								</h2>
								<div
									className="flex flex-wrap gap-2"
									role="group"
									aria-label="Представление таблицы"
								>
									{[
										["schema", "Колонки"],
										["relations", "Связи и индексы"],
										["data", "Данные"],
									].map(([key, label]) => (
										<ActionButton
											key={key}
											variant={
												tab === key
													? "primary"
													: "outline"
											}
											aria-pressed={tab === key}
											onClick={() => setTab(key)}
										>
											{label}
										</ActionButton>
									))}
								</div>
							</div>
							<DataBoundary
								loading={loading}
								error={error}
								onRetry={() =>
									setRevision((value) => value + 1)
								}
							>
								{schema && tab === "schema" && (
									<div className="overflow-auto rounded-md border">
										<table className="w-full text-left text-sm">
											<thead>
												<tr className="border-b bg-muted">
													<th className="p-3">
														Колонка
													</th>
													<th className="p-3">
														Тип PostgreSQL
													</th>
													<th className="p-3">
														Ограничения
													</th>
												</tr>
											</thead>
											<tbody>
												{schema.fields.map((field) => (
													<tr
														key={field.name}
														className="border-b last:border-0"
													>
														<td className="p-3 font-mono">
															{field.name}
														</td>
														<td className="p-3">
															{field.type}
														</td>
														<td className="p-3">
															{field.primary
																? "PRIMARY KEY · "
																: ""}
															{field.nullable
																? "NULL"
																: "NOT NULL"}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								)}
								{schema && tab === "relations" && (
									<div className="space-y-5">
										{[
											["relations", "Внешние ключи"],
											["indexes", "Индексы"],
										].map(([key, title]) => (
											<section
												key={key}
												className="panel space-y-3"
											>
												<h3 className="font-semibold">
													{title}
												</h3>
												{schema[key].map((item) => (
													<div
														key={item.name}
														className="border-t pt-3"
													>
														<p className="text-sm font-medium">
															{item.name}
														</p>
														<pre className="mt-1 overflow-auto text-xs">
															{item.definition}
														</pre>
													</div>
												))}
												{!schema[key].length && (
													<p className="text-sm text-muted-foreground">
														Нет записей.
													</p>
												)}
											</section>
										))}
									</div>
								)}
								{data && tab === "data" && (
									<div className="space-y-3">
										<p className="text-sm text-muted-foreground">
											Доступно записей: {data.total}.
											Редактирование - в соответствующем
											разделе проекта.
										</p>
										<div className="max-h-[60vh] overflow-auto rounded-md border">
											<table className="w-full text-left text-xs">
												<thead>
													<tr>
														{columns.map(
															(field) => (
																<th
																	key={
																		field.name
																	}
																	className="border-b bg-muted p-3"
																>
																	{field.name}
																</th>
															),
														)}
													</tr>
												</thead>
												<tbody>
													{data.items.map(
														(row, index) => (
															<tr
																key={
																	row.id ||
																	index
																}
															>
																{columns.map(
																	(field) => (
																		<td
																			key={
																				field.name
																			}
																			className="max-w-xs break-words border-b p-3"
																		>
																			{typeof row[
																				field
																					.name
																			] ===
																			"object"
																				? JSON.stringify(
																						row[
																							field
																								.name
																						],
																					)
																				: String(
																						row[
																							field
																								.name
																						] ??
																							"-",
																					)}
																		</td>
																	),
																)}
															</tr>
														),
													)}
												</tbody>
											</table>
											{!data.items.length && (
												<p className="p-5 text-sm">
													В этой таблице нет доступных
													записей.
												</p>
											)}
										</div>
										<div className="flex items-center gap-3">
											<ActionButton
												variant="outline"
												disabled={page === 1}
												onClick={() =>
													setPage(
														(value) => value - 1,
													)
												}
											>
												Назад
											</ActionButton>
											<span className="text-sm">
												Страница {page}
											</span>
											<ActionButton
												variant="outline"
												disabled={
													page * 25 >= data.total
												}
												onClick={() =>
													setPage(
														(value) => value + 1,
													)
												}
											>
												Далее
											</ActionButton>
										</div>
									</div>
								)}
							</DataBoundary>
						</section>
					</div>
				</>
			)}
		</div>
	);
}