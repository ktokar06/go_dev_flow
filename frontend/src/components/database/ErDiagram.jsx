import { KeyRound, Link2 } from "components/ui/icons";
import { RELATIONAL_TABLES, RELATIONS, ENTITY_INDEX } from "lib/dbSchema";
import { cn } from "lib/utils";

const CARD_W = 204;
const CARD_H = 168;
const GAP_X = 92;
const GAP_Y = 74;

const pos = (name) => {
	const table = ENTITY_INDEX[name];
	return {
		x: (table?.position?.col ?? 0) * (CARD_W + GAP_X),
		y: (table?.position?.row ?? 0) * (CARD_H + GAP_Y),
	};
};

const edge = (from, to) => {
	const a = pos(from);
	const b = pos(to);
	const ax = a.x + CARD_W / 2;
	const ay = a.y + CARD_H / 2;
	const bx = b.x + CARD_W / 2;
	const by = b.y + CARD_H / 2;
	const dx = bx - ax;
	const dy = by - ay;
	const horizontal = Math.abs(dx) >= Math.abs(dy);
	const sx = ax + (horizontal ? Math.sign(dx) * (CARD_W / 2) : 0);
	const sy = ay + (horizontal ? 0 : Math.sign(dy) * (CARD_H / 2));
	const ex = bx - (horizontal ? Math.sign(dx) * (CARD_W / 2) : 0);
	const ey = by - (horizontal ? 0 : Math.sign(dy) * (CARD_H / 2));
	const path = horizontal
		? `M ${sx} ${sy} C ${sx + dx * 0.35} ${sy}, ${ex - dx * 0.35} ${ey}, ${ex} ${ey}`
		: `M ${sx} ${sy} C ${sx} ${sy + dy * 0.35}, ${ex} ${ey - dy * 0.35}, ${ex} ${ey}`;
	return { path, label: { x: (sx + ex) / 2, y: (sy + ey) / 2 } };
};

const relations = RELATIONS.filter(
	(relation) =>
		ENTITY_INDEX[relation.from]?.kind === "relational" &&
		ENTITY_INDEX[relation.to]?.kind === "relational",
);

const cols = Math.max(...RELATIONAL_TABLES.map((table) => table.position.col)) + 1;
const rows = Math.max(...RELATIONAL_TABLES.map((table) => table.position.row)) + 1;
const boardW = cols * CARD_W + (cols - 1) * GAP_X;
const boardH = rows * CARD_H + (rows - 1) * GAP_Y;

export default function ErDiagram({ onSelect, selected }) {
	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center gap-3 text-[10.5px] text-muted-foreground">
				<span className="flex items-center gap-1.5">
					<span className="h-0.5 w-6 rounded bg-foreground/40" /> внешний ключ N:1
				</span>
				<span className="flex items-center gap-1.5">
					<span className="h-0.5 w-6 rounded border-t border-dashed border-foreground/40" />{" "}
					связь N:M
				</span>
				<span className="flex items-center gap-1.5">
					<KeyRound className="h-3 w-3" /> первичный ключ
				</span>
				<span className="ml-auto">Клик по таблице открывает её схему</span>
			</div>

			<div className="overflow-auto scroll-thin rounded-2xl border border-border/80 bg-card/40 p-4">
				<div className="relative" style={{ width: boardW, height: boardH }}>
					<svg
						className="absolute inset-0"
						width={boardW}
						height={boardH}
						aria-hidden="true"
					>
						<defs>
							<marker
								id="er-arrow"
								markerWidth="7"
								markerHeight="7"
								refX="6"
								refY="3.5"
								orient="auto"
							>
								<path
									d="M0 0 L7 3.5 L0 7 z"
									fill="currentColor"
									className="text-muted-foreground"
								/>
							</marker>
						</defs>
						{relations.map((relation) => {
							const geometry = edge(relation.from, relation.to);
							return (
								<g key={`${relation.from}-${relation.field}`}>
									<path
										d={geometry.path}
										fill="none"
										stroke="currentColor"
										className="text-muted-foreground/50"
										strokeWidth="1.2"
										strokeDasharray={
											relation.kind === "N:M" ? "4 3" : undefined
										}
										markerEnd="url(#er-arrow)"
									/>
									<g>
										<rect
											x={geometry.label.x - 34}
											y={geometry.label.y - 8}
											width="68"
											height="15"
											rx="4"
											className="fill-background"
											opacity="0.92"
										/>
										<text
											x={geometry.label.x}
											y={geometry.label.y + 3}
											textAnchor="middle"
											className="num fill-muted-foreground"
											fontSize="8.5"
										>
											{relation.field}
										</text>
									</g>
								</g>
							);
						})}
					</svg>

					{RELATIONAL_TABLES.map((table) => (
						<button
							key={table.name}
							type="button"
							onClick={() => onSelect?.(table.name)}
							style={{
								left: pos(table.name).x,
								top: pos(table.name).y,
								width: CARD_W,
								height: CARD_H,
							}}
							className={cn(
								"absolute overflow-hidden rounded-xl border bg-card p-2.5 text-left shadow-sm transition hover:border-foreground/25",
								selected === table.name
									? "border-accent ring-2 ring-accent/20"
									: "border-border",
							)}
						>
							<div className="flex items-baseline justify-between gap-1">
								<span className="truncate text-[12px] font-semibold">
									{table.label}
								</span>
								<span className="num shrink-0 text-[9px] text-muted-foreground">
									{table.name}
								</span>
							</div>
							<div className="mt-1 space-y-0.5 border-t border-border/60 pt-1">
								{table.fields.slice(0, 6).map((item) => (
									<div key={item.name} className="flex items-center gap-1">
										{item.pk ? (
											<KeyRound className="h-2.5 w-2.5 shrink-0 text-[#886f44]" />
										) : item.fk || item.fkMany ? (
											<Link2 className="h-2.5 w-2.5 shrink-0 text-[#58665f]" />
										) : (
											<span className="w-2.5 shrink-0" />
										)}
										<span
											className={cn(
												"num truncate text-[9.5px]",
												item.pk || item.fk || item.fkMany
													? "font-medium"
													: "text-muted-foreground",
											)}
										>
											{item.name}
										</span>
										<span className="num ml-auto shrink-0 text-[8.5px] text-muted-foreground/70">
											{item.type}
										</span>
									</div>
								))}
								{table.fields.length > 6 && (
									<p className="num text-[9px] text-muted-foreground/70">
										+{table.fields.length - 6} полей
									</p>
								)}
							</div>
						</button>
					))}
				</div>
			</div>

			<p className="text-[10.5px] leading-relaxed text-muted-foreground">
				Документные коллекции (Document, IntegrationEvent) на схеме не показаны: они хранят
				вложенный JSON и ссылаются на проекты внутри документа, без жёстких внешних ключей.
			</p>
		</div>
	);
}
