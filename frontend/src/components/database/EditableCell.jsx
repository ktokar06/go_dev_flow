import { useEffect, useRef, useState } from "react";
import { entities } from "api/client";
import { formatDate } from "lib/format";
import { cn } from "lib/utils";

const norm = (value) => (value === null || value === undefined ? "" : String(value));

const inputClass =
	"w-full rounded border border-input bg-card px-1.5 py-0.5 text-[11.5px] outline-none focus:border-foreground/40 focus:ring-1 focus:ring-ring/20";

export default function EditableCell({ entity, record, field, lookups, onSaved }) {
	const [editing, setEditing] = useState(false);
	const [value, setValue] = useState(norm(record[field.name]));
	const [saving, setSaving] = useState(false);
	const busy = useRef(false);
	const storedValue = record[field.name];

	useEffect(() => {
		if (!editing) setValue(norm(storedValue));
	}, [storedValue, editing]);

	const link = field.fk || field.fkMany;

	const display = () => {
		const raw = record[field.name];
		if (field.fk) {
			const list = lookups[field.fk.table] || [];
			const hit = list.find((row) => norm(row[field.fk.valueField]) === norm(raw));
			return hit ? hit[field.fk.labelField] : raw || "—";
		}
		if (field.fkMany) return Array.isArray(raw) ? `${raw.length} зап.` : "—";
		if (field.options) return field.options[raw]?.label || raw || "—";
		if (field.type === "date") return formatDate(raw);
		if (field.type === "boolean") return raw ? "Да" : "Нет";
		if (field.type === "number")
			return raw === undefined || raw === null || raw === "" ? "—" : raw;
		if (Array.isArray(raw)) return `${raw.length} зап.`;
		return raw || "—";
	};

	const commit = async (next) => {
		if (busy.current) return;
		busy.current = true;
		setEditing(false);
		if (norm(next) !== norm(record[field.name])) {
			setSaving(true);
			try {
				const payload =
					field.type === "number" ? (next === "" ? null : Number(next)) : next;
				await entities[entity].update(record.id, { [field.name]: payload });
				onSaved?.();
			} finally {
				setSaving(false);
			}
		}
		setTimeout(() => {
			busy.current = false;
		}, 0);
	};

	if (editing) {
		if (field.options) {
			return (
				<select
					autoFocus
					value={value}
					className={inputClass}
					onChange={(event) => commit(event.target.value)}
					onBlur={() => commit(value)}
				>
					{Object.entries(field.options).map(([key, meta]) => (
						<option key={key} value={key}>
							{meta.label}
						</option>
					))}
				</select>
			);
		}

		if (link) {
			const list = lookups[link.table] || [];
			return (
				<select
					autoFocus
					value={value}
					className={inputClass}
					onChange={(event) => commit(event.target.value)}
					onBlur={() => commit(value)}
				>
					<option value="">— не выбрано</option>
					{list.map((row) => (
						<option key={row.id} value={norm(row[link.valueField])}>
							{row[link.labelField] || row[link.valueField]}
						</option>
					))}
				</select>
			);
		}

		if (field.type === "boolean") {
			return (
				<select
					autoFocus
					value={value}
					className={inputClass}
					onChange={(event) => commit(event.target.value === "true")}
					onBlur={() => commit(value === "true")}
				>
					<option value="true">Да</option>
					<option value="false">Нет</option>
				</select>
			);
		}

		return (
			<input
				autoFocus
				type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
				value={value}
				className={inputClass}
				onChange={(event) => setValue(event.target.value)}
				onBlur={() => commit(value)}
				onKeyDown={(event) => {
					if (event.key === "Enter") commit(value);
					if (event.key === "Escape") {
						setValue(norm(record[field.name]));
						setEditing(false);
					}
				}}
			/>
		);
	}

	return (
		<button
			type="button"
			disabled={field.readOnly || field.type === "array" || field.type === "uuid"}
			onClick={() => setEditing(true)}
			className={cn(
				"block max-w-[240px] truncate rounded px-1 py-0.5 text-left transition",
				!field.readOnly &&
					field.type !== "array" &&
					field.type !== "uuid" &&
					"hover:bg-muted",
				link && "text-foreground underline decoration-black/20 underline-offset-2",
				saving && "opacity-50",
			)}
			title={field.readOnly ? "Поле только для чтения" : "Нажмите, чтобы изменить"}
		>
			{display()}
		</button>
	);
}
