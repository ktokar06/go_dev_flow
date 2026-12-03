export default function StatusChip({
	map,
	value,
	dot = false,
	className = "",
}) {
	const item = map?.[value] || {
		label: value || "-",
		className: "chip-idle",
	};
	return (
		<span className={`${item.className} ${className}`}>
			{dot && (
				<span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
			)}
			{item.label}
		</span>
	);
}