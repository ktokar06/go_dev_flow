const TONES = {
	ok: "status-success",
	warn: "status-warning",
	risk: "status-danger",
	neutral: "status-info",
};

export default function ProgressBar({
	value = 0,
	tone = "neutral",
	label,
	hint,
	className = "",
}) {
	const percent = Math.max(0, Math.min(100, Math.round(value || 0)));
	return (
		<div className={className}>
			{(label || hint) && (
				<div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
					<span>{label}</span>
					<span className="num">{hint ?? `${percent}%`}</span>
				</div>
			)}
			<div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
				<div
					className={`h-full rounded-full transition-all ${TONES[tone] || TONES.neutral}`}
					style={{ width: `${percent}%` }}
				/>
			</div>
		</div>
	);
}