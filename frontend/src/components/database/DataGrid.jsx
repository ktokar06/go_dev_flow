import { useEffect, useMemo, useState } from "react";
import { Search } from "components/ui/icons";
import { entities } from "api/client";
import { useCollection } from "hooks/useCollection";
import { asItems } from "lib/format";
import EditableCell from "components/database/EditableCell";

function useLookups(table) {
	const [cache, setCache] = useState({});
	const targets = useMemo(
		() => [...new Set(table.fields.filter((item) => item.fk).map((item) => item.fk.table))],
		[table],
	);

	useEffect(() => {
		let alive = true;
		targets.forEach((name) => {
			const entity = entities[name];
			if (!entity?.list) return;
			entity
				.list("-created_date", 300)
				.then((res) => {
					if (alive) setCache((prev) => ({ ...prev, [name]: asItems(res) }));
				})
				.catch(() => {});
		});
		return () => {
			alive = false;
		};
	}, [targets]);

	return cache;
}

export default function DataGrid({ table }) {
	const { items, loading, reload } = useCollection(table.name, {
		sort: "-created_date",
		limit: 100,
	});
	const lookups = useLookups(table);
	const [query, setQuery] = useState("");

	const columns = useMemo(
		() =>
			table.fields
				.filter((item) => item.grid !== false && item.type !== "array" && !item.fkMany)
				.slice(0, 8),
		[table],
	);

	const rows = useMemo(() => {
		const value = query.trim().toLowerCase();
		if (!value) return items;
		return items.filter((item) =>
			columns.some((column) =>
				String(item[column.name] ?? "")
					.toLowerCase()
					.includes(value),
			),
		);
	}, [items, columns, query]);

	return (
		<div className="space-y-2.5">
			<div className="flex flex-wrap items-center gap-2">
				<div className="relative min-w-[180px] flex-1">
					<Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
					<input
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder={`Поиск в ${table.label.toLowerCase()}…`}
						className="search-field h-8 w-full rounded-lg border border-input bg-card pl-7 pr-2 text-[11.5px] outline-none focus:border-foreground/30"
					/>
				</div>
				<span className="chip-idle">
					{rows.length} из {items.length}
				</span>
				<span className="text-[10.5px] text-muted-foreground">
					Клик по ячейке — редактирование
				</span>
			</div>

			<div className="max-h-[520px] overflow-auto scroll-thin rounded-xl border border-border/70">
				<table className="w-full border-collapse text-[11.5px]">
					<thead className="sticky top-0 z-10 bg-background">
						<tr className="text-left">
							{columns.map((column) => (
								<th
									key={column.name}
									className="whitespace-nowrap border-b border-border/70 px-2 py-1.5"
								>
									<span className="num block text-[9.5px] font-semibold text-foreground/80">
										{column.name}
									</span>
									<span className="block text-[9px] uppercase tracking-[0.08em] text-muted-foreground/70">
										{column.label}
									</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{loading && (
							<tr>
								<td
									colSpan={columns.length}
									className="px-3 py-6 text-center text-[11px] text-muted-foreground"
								>
									Загружаем записи…
								</td>
							</tr>
						)}
						{!loading && rows.length === 0 && (
							<tr>
								<td
									colSpan={columns.length}
									className="px-3 py-6 text-center text-[11px] text-muted-foreground"
								>
									Записей не найдено
								</td>
							</tr>
						)}
						{!loading &&
							rows.map((record) => (
								<tr
									key={record.id}
									className="border-b border-border/40 last:border-0 hover:bg-muted/40"
								>
									{columns.map((column) => (
										<td key={column.name} className="px-2 py-1 align-middle">
											<EditableCell
												entity={table.name}
												record={record}
												field={column}
												lookups={lookups}
												onSaved={reload}
											/>
										</td>
									))}
								</tr>
							))}
					</tbody>
				</table>
			</div>

			<p className="text-[10.5px] text-muted-foreground">
				Показаны последние 100 записей. Изменения сохраняются сразу и сразу видны во всех
				разделах платформы.
			</p>
		</div>
	);
}
