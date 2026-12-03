import { InlineText } from "components/workitem/InlineField";

export default function DetailSection({
	title,
	hint,
	value,
	placeholder,
	onSave,
	mono = false,
}) {
	return (
		<section>
			<h2 className="text-[16px] font-semibold">{title}</h2>
			{hint && (
				<p className="mt-0.5 text-[12px] text-[var(--ds-text-subtlest)]">
					{hint}
				</p>
			)}
			<div className={mono ? "mt-1 font-mono text-[13px]" : "mt-1"}>
				<InlineText
					label={title}
					value={value || ""}
					placeholder={placeholder}
					multiline
					onSave={onSave}
				/>
			</div>
		</section>
	);
}