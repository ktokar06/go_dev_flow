export function splitSteps(steps) {
	return String(steps || "")
		.split("\n")
		.map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").trim())
		.filter(Boolean);
}

export default function StepsChecklist({
	steps,
	done = [],
	onToggle,
	busy = false,
}) {
	const items = splitSteps(steps);
	if (!items.length)
		return (
			<p className="mt-2 text-[14px] text-[var(--ds-text-subtle)]">
				Шаги не описаны. Откройте «Редактировать шаги».
			</p>
		);

	return (
		<ol className="jira-rows mt-2 divide-y overflow-hidden">
			{items.map((step, index) => {
				const checked = done.includes(index);
				return (
					<li key={`${index}-${step.slice(0, 12)}`}>
						<label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-[14px]">
							<input
								type="checkbox"
								checked={checked}
								disabled={busy}
								onChange={() => onToggle?.(index)}
								className="mt-0.5 h-4 w-4 shrink-0"
							/>
							<span className="num w-5 shrink-0 text-[13px] text-[var(--ds-text-subtlest)]">
								{index + 1}.
							</span>
							<span
								className={
									checked
										? "text-[var(--ds-text-subtle)] line-through"
										: ""
								}
							>
								{step}
							</span>
						</label>
					</li>
				);
			})}
		</ol>
	);
}