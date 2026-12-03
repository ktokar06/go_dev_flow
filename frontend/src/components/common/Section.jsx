import { useId } from "react";
import { cn } from "lib/utils";

export default function Section({
	eyebrow,
	title,
	hint,
	action,
	index = 0,
	className,
	children,
}) {
	const id = useId();
	return (
		<section
			aria-labelledby={id}
			className={cn("gdf-frame gdf-rise", className)}
			style={{ "--i": index }}
		>
			<header className="gdf-frame-head flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
				<div className="min-w-0">
					{eyebrow && <p className="eyebrow">{eyebrow}</p>}
					<h2
						id={id}
						className={cn(
							"text-[19px] leading-tight",
							eyebrow && "mt-1",
						)}
					>
						{title}
					</h2>
					{hint && (
						<p className="mt-1 text-[13px] text-muted-foreground">
							{hint}
						</p>
					)}
				</div>
				{action && (
					<div className="flex shrink-0 items-center gap-3">
						{action}
					</div>
				)}
			</header>
			<div className="mt-4">{children}</div>
		</section>
	);
}