import { useEffect, useRef, useState } from "react";
import * as Menu from "components/ui/popup";
import { Check, Search } from "components/ui/icons";
import { Avatar } from "components/workitem/IssueBits";
import { cn } from "lib/utils";

export function FieldRow({ label, children }) {
	return (
		<div className="ds-field-row">
			<dt className="ds-field-label">{label}</dt>
			<dd className="min-w-0">{children}</dd>
		</div>
	);
}

export function InlineSelect({
	label,
	value,
	options,
	onChange,
	renderValue,
	placeholder = "Нет",
	searchable = false,
}) {
	const [query, setQuery] = useState("");
	const current = options.find((option) => option.value === (value ?? ""));
	const visible =
		searchable && query
			? options.filter((option) =>
					option.label.toLowerCase().includes(query.toLowerCase()),
				)
			: options;
	return (
		<Menu.Root onOpenChange={(open) => !open && setQuery("")}>
			<Menu.Trigger asChild>
				<button
					type="button"
					aria-label={`${label}: ${current?.label || placeholder}`}
					className="ds-inline-trigger"
				>
					{renderValue ? (
						renderValue(current)
					) : (
						<span
							className={cn(
								!current && "text-[var(--ds-text-subtlest)]",
							)}
						>
							{current?.label || placeholder}
						</span>
					)}
				</button>
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content
					align="start"
					sideOffset={4}
					className="z-50 max-h-[320px] w-64 overflow-y-auto py-1 text-[var(--ds-text)] outline-none"
				>
					{searchable && (
						<div className="px-2 pb-1 pt-1">
							<label className="flex h-8 items-center gap-2 rounded-[4px] border border-[var(--ds-border-input)] px-2">
								<Search
									aria-hidden="true"
									className="h-3.5 w-3.5 text-[var(--ds-text-subtlest)]"
								/>
								<span className="sr-only">Поиск</span>
								<input
									autoFocus
									value={query}
									onChange={(event) =>
										setQuery(event.target.value)
									}
									onKeyDown={(event) =>
										event.stopPropagation()
									}
									placeholder="Поиск"
									className="gdf-bare h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] outline-none"
								/>
							</label>
						</div>
					)}
					<Menu.RadioGroup
						value={value ?? ""}
						onValueChange={onChange}
					>
						{visible.map((option) => (
							<Menu.RadioItem
								key={option.value}
								value={option.value}
								className="gdf-menu-item"
							>
								<span className="min-w-0 flex-1 truncate">
									{option.node || option.label}
								</span>
								<Menu.ItemIndicator>
									<Check className="h-3.5 w-3.5" />
								</Menu.ItemIndicator>
							</Menu.RadioItem>
						))}
						{visible.length === 0 && (
							<p className="px-3 py-2 text-[13px] text-[var(--ds-text-subtlest)]">
								Ничего не найдено
							</p>
						)}
					</Menu.RadioGroup>
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}

export function PersonSelect({ label, value, members, onChange }) {
	const options = [
		{ value: "", label: "Не назначено" },
		...members.map((member) => ({
			value: member.name,
			label: member.name,
		})),
	];
	if (value && !members.some((member) => member.name === value))
		options.push({ value, label: value });
	return (
		<InlineSelect
			label={label}
			value={value || ""}
			searchable
			options={options.map((option) => ({
				...option,
				node: (
					<span className="flex items-center gap-2">
						<Avatar name={option.value} size={24} />
						{option.label}
					</span>
				),
			}))}
			onChange={onChange}
			renderValue={(current) => (
				<span className="flex items-center gap-2">
					<Avatar name={current?.value} size={24} />
					<span
						className={cn(
							!current?.value && "text-[var(--ds-text-subtlest)]",
						)}
					>
						{current?.label || "Не назначено"}
					</span>
				</span>
			)}
		/>
	);
}

export function InlineText({
	label,
	value,
	onSave,
	placeholder = "Нет",
	type = "text",
	multiline = false,
	className,
}) {
	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState(value ?? "");
	const ref = useRef(null);
	useEffect(() => setDraft(value ?? ""), [value]);
	useEffect(() => {
		if (editing) ref.current?.focus();
	}, [editing]);

	const commit = () => {
		setEditing(false);
		if ((draft ?? "") !== (value ?? "")) onSave(draft);
	};
	const cancel = () => {
		setDraft(value ?? "");
		setEditing(false);
	};

	if (!editing) {
		return (
			<button
				type="button"
				aria-label={`${label}: ${value || placeholder}. Изменить`}
				onClick={() => setEditing(true)}
				className={cn(
					"ds-inline-trigger",
					multiline &&
						"items-start whitespace-pre-line py-1.5 text-left",
					className,
				)}
			>
				<span
					className={cn(!value && "text-[var(--ds-text-subtlest)]")}
				>
					{display(value, type) || placeholder}
				</span>
			</button>
		);
	}
	const Tag = multiline ? "textarea" : "input";
	return (
		<div>
			<Tag
				ref={ref}
				type={multiline ? undefined : type}
				aria-label={label}
				value={draft ?? ""}
				rows={multiline ? 5 : undefined}
				onChange={(event) => setDraft(event.target.value)}
				onBlur={multiline ? undefined : commit}
				onKeyDown={(event) => {
					if (event.key === "Escape") cancel();
					if (event.key === "Enter" && !multiline)
						event.currentTarget.blur();
				}}
				className={cn(
					"w-full text-[14px]",
					multiline && "py-2 leading-relaxed",
				)}
			/>
			{multiline && (
				<div className="mt-2 flex gap-2">
					<button
						type="button"
						onClick={commit}
						className="ds-btn ds-btn-primary"
					>
						Сохранить
					</button>
					<button
						type="button"
						onClick={cancel}
						className="ds-btn ds-btn-subtle"
					>
						Отмена
					</button>
				</div>
			)}
		</div>
	);
}

function display(value, type) {
	if (!value) return "";
	if (type === "date") {
		const date = new Date(value);
		return Number.isNaN(date.getTime())
			? value
			: date.toLocaleDateString("ru-RU", {
					day: "numeric",
					month: "short",
					year: "numeric",
				});
	}
	return value;
}