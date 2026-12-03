import { useEffect, useId, useRef, useState } from "react";
import { apiFetch } from "api/client";
import { DataBoundary } from "components/common/States";
import ActionButton from "components/common/ActionButton";

export default function ERDiagram() {
	const [tables, setTables] = useState([]);
	const [selected, setSelected] = useState("");
	const [zoom, setZoom] = useState(1);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [revision, setRevision] = useState(0);
	const viewport = useRef(null);
	const id = useId();
	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError(null);
		apiFetch("/api/database/schema?scope=all", {
			signal: controller.signal,
		})
			.then((result) => {
				if (!controller.signal.aborted) setTables(result.tables);
			})
			.catch((reason) => {
				if (!controller.signal.aborted) setError(reason);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [revision]);
	const columns = Math.max(1, Math.ceil(Math.sqrt(tables.length)));
	const rowHeights = [];
	tables.forEach((table, index) => {
		const row = Math.floor(index / columns);
		rowHeights[row] = Math.max(
			rowHeights[row] || 0,
			52 + table.fields.length * 22,
		);
	});
	const positions = new Map(
		tables.map((table, index) => [
			table.name,
			{
				x: 32 + (index % columns) * 410,
				y:
					32 +
					rowHeights
						.slice(0, Math.floor(index / columns))
						.reduce((total, height) => total + height + 80, 0),
				height: 52 + table.fields.length * 22,
			},
		]),
	);
	const links = tables.flatMap((table) =>
		table.relations
			.filter((relation) => positions.has(relation.target_table))
			.map((relation) => ({ ...relation, source: table.name })),
	);
	const width = columns * 410 + 32;
	const height = rowHeights.reduce((total, value) => total + value + 80, 32);
	const zoomSteps = [0.05, 0.1, 0.15, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
	const changeZoom = (value) => setZoom(Math.max(0.05, Math.min(2, value)));
	const stepZoom = (direction) => {
		const next =
			direction > 0
				? zoomSteps.find((value) => value > zoom + 0.001)
				: [...zoomSteps]
						.reverse()
						.find((value) => value < zoom - 0.001);
		if (next) changeZoom(next);
	};
	const fitDiagram = () => {
		if (!viewport.current) return;
		changeZoom(
			Math.min(
				(viewport.current.clientWidth - 16) / width,
				(window.innerHeight * 0.65) / height,
			),
		);
		viewport.current.scrollTo({ left: 0, top: 0 });
	};
	const locate = (name) => {
		setSelected(name);
		const position = positions.get(name);
		if (position)
			viewport.current?.scrollTo({
				left: Math.max(0, position.x * zoom - 24),
				top: Math.max(0, position.y * zoom - 24),
			});
	};

	return (
		<section className="min-w-0 space-y-4">
			<div className="flex flex-wrap items-end gap-3">
				<label className="grid min-w-0 gap-2 text-sm">
					Найти таблицу
					<select
						className="max-w-full"
						value={selected}
						onChange={(event) => locate(event.target.value)}
					>
						<option value="">Все таблицы</option>
						{tables.map((table) => (
							<option key={table.name}>{table.name}</option>
						))}
					</select>
				</label>
				<label className="grid gap-2 text-sm">
					Масштаб
					<select
						value={zoom}
						onChange={(event) =>
							setZoom(Number(event.target.value))
						}
					>
						{[...new Set([...zoomSteps, zoom])]
							.sort((a, b) => a - b)
							.map((value) => (
								<option key={value} value={value}>
									{Math.round(value * 100)}%
								</option>
							))}
					</select>
				</label>
				<ActionButton
					variant="outline"
					aria-label="Уменьшить масштаб"
					disabled={zoom <= 0.05}
					onClick={() => stepZoom(-1)}
				>
					−
				</ActionButton>
				<ActionButton
					variant="outline"
					aria-label="Увеличить масштаб"
					disabled={zoom >= 2}
					onClick={() => stepZoom(1)}
				>
					+
				</ActionButton>
				<ActionButton
					variant="outline"
					onClick={fitDiagram}
					disabled={loading}
				>
					Вписать схему
				</ActionButton>
				<ActionButton variant="outline" onClick={() => changeZoom(1)}>
					100%
				</ActionButton>
				<ActionButton
					variant="outline"
					disabled={loading}
					onClick={() => setRevision((value) => value + 1)}
				>
					Обновить схему
				</ActionButton>
			</div>
			<p className="text-sm text-muted-foreground">
				Вся схема public: {tables.length} таблиц, {links.length} внешних
				ключей. Все поля включены; PK - первичный ключ, FK - внешний.
				Стрелка ведёт к целевой таблице.
			</p>
			<DataBoundary
				loading={loading}
				error={error}
				onRetry={() => setRevision((value) => value + 1)}
			>
				<div
					ref={viewport}
					className="max-h-[70vh] overflow-auto"
					tabIndex={0}
					role="region"
					aria-label="ER-схема всей базы данных"
					onKeyDown={(event) => {
						if (!["-", "+", "=", "0"].includes(event.key)) return;
						event.preventDefault();
						if (event.key === "0") changeZoom(1);
						else stepZoom(event.key === "-" ? -1 : 1);
					}}
				>
					<svg
						viewBox={`0 0 ${width} ${height}`}
						width={width * zoom}
						height={height * zoom}
						role="img"
						aria-labelledby={`${id}-title`}
						className="max-w-none text-foreground"
					>
						<title id={`${id}-title`}>
							Все таблицы и связи базы данных
						</title>
						<defs>
							<marker
								id={`${id}-arrow`}
								markerWidth="8"
								markerHeight="8"
								refX="7"
								refY="4"
								orient="auto"
							>
								<path
									d="M0 0 L8 4 L0 8"
									fill="none"
									stroke="currentColor"
								/>
							</marker>
						</defs>
						{links.map((link, index) => {
							const source = positions.get(link.source);
							const target = positions.get(link.target_table);
							const lane = 16 + (index % 8) * 4;
							const same = source === target;
							const x = source.x + 350,
								y = source.y + 22;
							const endX = same ? x : target.x,
								endY = target.y + (same ? 44 : 22);
							return (
								<path
									key={`${link.source}:${link.name}`}
									data-er-link={link.name}
									d={
										same
											? `M${x} ${y} C${x + 70} ${y - 40}, ${x + 70} ${endY + 40}, ${endX} ${endY}`
											: `M${x} ${y} H${x + lane} V${source.y - lane} H${endX - lane} V${endY} H${endX}`
									}
									fill="none"
									stroke="currentColor"
									strokeOpacity="0.45"
									markerEnd={`url(#${id}-arrow)`}
								>
									<title>
										{link.source} ({link.columns.join(", ")}
										) → {link.target_table} (
										{link.target_columns.join(", ")})
									</title>
								</path>
							);
						})}
						{tables.map((table) => {
							const {
								x,
								y,
								height: tableHeight,
							} = positions.get(table.name);
							return (
								<g key={table.name} data-er-table={table.name}>
									<rect
										x={x}
										y={y}
										width="350"
										height={tableHeight}
										className="fill-background"
										stroke="currentColor"
									/>
									<text
										x={x + 12}
										y={y + 24}
										fill="currentColor"
										fontSize="15"
										fontWeight="600"
									>
										{table.name}
									</text>
									<line
										x1={x}
										y1={y + 35}
										x2={x + 350}
										y2={y + 35}
										stroke="currentColor"
										strokeOpacity="0.3"
									/>
									{table.fields.map((field, row) => (
										<text
											key={field.name}
											x={x + 12}
											y={y + 55 + row * 22}
											fill="currentColor"
											fontSize="12"
										>
											<title>
												{field.name}: {field.type}
												{field.nullable
													? ""
													: " NOT NULL"}
											</title>
											{field.primary
												? "PK "
												: table.relations.some((link) =>
															link.columns.includes(
																field.name,
															),
													  )
													? "FK "
													: ""}
											{field.name}
											<tspan x={x + 225} fontSize="10">
												{field.type.length > 19
													? `${field.type.slice(0, 18)}…`
													: field.type}
											</tspan>
										</text>
									))}
								</g>
							);
						})}
					</svg>
				</div>
				<details>
					<summary className="cursor-pointer text-sm">
						Список всех связей ({links.length})
					</summary>
					<ul className="divide-y text-sm">
						{links.map((link) => (
							<li
								key={`${link.source}:${link.name}`}
								className="break-words py-3"
							>
								<strong>{link.source}</strong> (
								{link.columns.join(", ")}) →{" "}
								<strong>{link.target_table}</strong> (
								{link.target_columns.join(", ")})
							</li>
						))}
					</ul>
				</details>
			</DataBoundary>
		</section>
	);
}
