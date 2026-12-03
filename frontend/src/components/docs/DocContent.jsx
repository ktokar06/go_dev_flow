export default function DocContent({ content }) {
	const blocks = (content || "")
		.split("\n")
		.filter((line) => line.trim().length > 0);

	if (!blocks.length) {
		return (
			<p className="text-[12.5px] text-muted-foreground">
				Текст документа пока не заполнен.
			</p>
		);
	}

	return (
		<div className="space-y-2.5">
			{blocks.map((line, index) => {
				if (line.startsWith("## ")) {
					return (
						<h3
							key={index}
							className="pt-2 text-[14px] font-semibold"
						>
							{line.replace("## ", "")}
						</h3>
					);
				}
				if (line.startsWith("- ") || line.startsWith("1. ")) {
					return (
						<p
							key={index}
							className="flex gap-2 text-[12.5px] leading-relaxed text-foreground/85"
						>
							<span className="text-accent">•</span>
							{line.replace(/^(- |\d+\. )/, "")}
						</p>
					);
				}
				return (
					<p
						key={index}
						className="text-[12.5px] leading-relaxed text-foreground/80"
					>
						{line.replaceAll("`", "")}
					</p>
				);
			})}
		</div>
	);
}