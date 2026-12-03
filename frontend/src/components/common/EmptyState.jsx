import { cn } from "lib/utils";

export default function EmptyState({
	icon: Icon,
	title,
	hint,
	text,
	action,
	bare = false,
	tall = false,
	className,
	children,
}) {
	const body = text ?? hint;
	return (
		<div
			className={cn(
				"flex flex-col items-start justify-center gap-1 py-6 text-left",
				tall && "min-h-[240px]",
				!bare && "border-t border-dashed",
				className,
			)}
		>
			{Icon && (
				<Icon
					aria-hidden="true"
					className="mb-2 h-5 w-5 text-muted-foreground"
					strokeWidth={1.6}
				/>
			)}
			<p className="text-[14px] font-medium">{title}</p>
			{body && (
				<p className="max-w-md text-[13px] leading-relaxed text-muted-foreground">
					{body}
				</p>
			)}
			{action && <div className="mt-3">{action}</div>}
			{children}
		</div>
	);
}