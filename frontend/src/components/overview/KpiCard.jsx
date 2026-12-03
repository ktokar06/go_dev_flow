import { cn } from "lib/utils";

const TONES = {
	neutral: "text-muted-foreground",
	ok: "text-[var(--ok)]",
	warn: "text-[var(--warn)]",
	risk: "text-[var(--risk)]",
};

export default function KpiCard({
	label,
	value,
	hint,
	trend,
	tone = "neutral",
	onClick,
}) {
	const Wrapper = onClick ? "button" : "div";

	return (
		<div className="py-4 pr-6">
			<Wrapper
				{...(onClick
					? { type: "button", onClick, "aria-haspopup": "dialog" }
					: {})}
				className={cn(
					"overview-metric block w-full text-left",
					onClick && "group",
				)}
				title={hint}
			>
				<span className="flex items-start justify-between gap-2">
					<span className="text-sm text-muted-foreground">
						{label}
					</span>
				</span>
				<span className="mt-3 flex flex-wrap items-end gap-2">
					<span
						className={cn(
							"num text-[36px] leading-none tracking-[-0.03em]",
							tone !== "neutral" && TONES[tone],
						)}
					>
						{value}
					</span>
					{trend && (
						<span
							className={cn(
								TONES[tone] || TONES.neutral,
								"mb-1 text-xs",
							)}
						>
							{trend}
						</span>
					)}
				</span>
				<span className="mt-3 block text-xs leading-relaxed text-muted-foreground">
					{hint}
				</span>
			</Wrapper>
		</div>
	);
}