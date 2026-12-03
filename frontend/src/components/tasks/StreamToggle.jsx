import { Layers } from "components/ui/icons";
import { STREAM } from "lib/labels";

export default function StreamToggle({ own, stream, onChange }) {
	if (!own) return null;
	return (
		<div
			role="group"
			aria-label="Направление"
			className="flex items-center gap-1"
		>
			<button
				type="button"
				aria-pressed={stream === own}
				onClick={() => onChange(own)}
				className="ds-btn ds-btn-subtle"
			>
				<Layers /> {STREAM[own]?.label || own}
			</button>
			<button
				type="button"
				aria-pressed={stream === null}
				onClick={() => onChange(null)}
				className="ds-btn ds-btn-subtle"
			>
				Все направления
			</button>
		</div>
	);
}