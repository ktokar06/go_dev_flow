import { KeyRound, Link2, Rows3 } from "components/ui/icons";
import { ArrowRight } from "components/ui/icons";
import { ENTITY_INDEX } from "lib/dbSchema";
import { cn } from "lib/utils";

export default function SchemaPanel({ table, count }) {
	const linked = table.fields.filter((item) => item.fk || item.fkMany);
	const indexes = [
		"id · PRIMARY",
		...linked.map((item) => `${item.name} · INDEX`),
		...(table.fields.some((item) => item.name === "status") ? ["status · INDEX"] : []),
	];

	return (
		<div className="space-y-4">
			<div>
				<div className="flex flex-wrap items-center gap-1.5">
					<span
						className={cn(
							"chip",
							table.kind === "relational" ? "chip-info" : "chip-idle",
						)}
					>
						{table.kind === "relational" ? "Реляционная" : "Документная"}
					</span>
					<span className="num text-[10.5px] text-muted-foreground">{table.name}</span>
					<span className="num flex items-center gap-1 text-[10.5px] text-muted-foreground">
						<Rows3 className="h-3 w-3" /> {count ?? "—"} строк
					</span>
				</div>
				<p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">
					{table.description}
				</p>
			</div>

			<div className="overflow-x-auto scroll-thin">
				<table className="w-full border-collapse text-[11.5px]">
					<thead>
						<tr className="border-b border-border/70 text-left text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
							<th className="px-1.5 py-1.5 font-medium">Колонка</th>
							<th className="px-1.5 py-1.5 font-medium">Тип</th>
							<th className="px-1.5 py-1.5 font-medium">Ключ</th>
							<th className="px-1.5 py-1.5 font-medium">Описание</th>
						</tr>
					</thead>
					<tbody>
						{table.fields.map((item) => (
							<tr key={item.name} className="border-b border-border/40 last:border-0">
								<td className="whitespace-nowrap px-1.5 py-1.5">
									<span
										className={cn(
											"num",
											item.pk || item.fk || item.fkMany
												? "font-semibold text-foreground"
												: "text-foreground/75",
										)}
									>
										{item.name}
									</span>
								</td>
								<td className="whitespace-nowrap px-1.5 py-1.5">
									<span className="chip-idle px-1.5 py-0.5 text-[9.5px]">
										{item.type}
									</span>
								</td>
								<td className="whitespace-nowrap px-1.5 py-1.5">
									{item.pk && (
										<span className="chip-warn gap-1 px-1.5 py-0.5 text-[9.5px]">
											<KeyRound className="h-2.5 w-2.5" /> PK
										</span>
									)}
									{(item.fk || item.fkMany) && (
										<span className="chip-info gap-1 px-1.5 py-0.5 text-[9.5px]">
											<Link2 className="h-2.5 w-2.5" />
											{item.fkMany ? "N:M" : "FK"}
										</span>
									)}
									{!item.pk && !item.fk && !item.fkMany && (
										<span className="text-muted-foreground/60">—</span>
									)}
								</td>
								<td className="px-1.5 py-1.5 text-[10.5px] text-muted-foreground">
									{item.note || item.label}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>

			<div className="grid gap-3 md:grid-cols-2">
				<div>
					<p className="eyebrow">Связи</p>
					<div className="mt-1.5 space-y-1">
						{linked.length === 0 && (
							<p className="text-[11px] text-muted-foreground">
								Внешних ключей нет — изолированная таблица.
							</p>
						)}
						{linked.map((item) => {
							const link = item.fk || item.fkMany;
							return (
								<div
									key={item.name}
									className="flex flex-wrap items-center gap-1 rounded-lg bg-muted/60 px-2 py-1 text-[10.5px]"
								>
									<span className="num">
										{table.name}.{item.name}
									</span>
									<ArrowRight className="h-2.5 w-2.5 text-muted-foreground" />
									<span className="num">
										{link.table}.{link.valueField}
									</span>
									<span className="chip-idle ml-auto px-1.5 py-0.5 text-[9px]">
										{item.fkMany ? "N:M" : "N:1"}
									</span>
								</div>
							);
						})}
					</div>
				</div>

				<div>
					<p className="eyebrow">Индексы</p>
					<div className="mt-1.5 flex flex-wrap gap-1">
						{indexes.map((index) => (
							<span
								key={index}
								className="num rounded-md bg-muted px-1.5 py-0.5 text-[9.5px] text-muted-foreground"
							>
								{index}
							</span>
						))}
					</div>
					<p className="eyebrow mt-3">Связанные таблицы</p>
					<div className="mt-1.5 flex flex-wrap gap-1">
						{[...new Set(linked.map((item) => (item.fk || item.fkMany).table))].map(
							(name) => (
								<span
									key={name}
									className="num rounded-md bg-muted px-1.5 py-0.5 text-[9.5px] text-foreground/80"
								>
									{ENTITY_INDEX[name]?.label || name}
								</span>
							),
						)}
						{linked.length === 0 && (
							<span className="text-[11px] text-muted-foreground">—</span>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
