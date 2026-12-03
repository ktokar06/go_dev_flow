import {
	Children,
	cloneElement,
	forwardRef,
	isValidElement,
	useId,
} from "react";
import { cn } from "lib/utils";

const base =
	"w-full text-[14px] text-foreground outline-none transition placeholder:text-muted-foreground/80 disabled:opacity-60";

export function Field({
	label,
	children,
	hint,
	error,
	required = false,
	className,
}) {
	const id = useId();
	const hintId = `${id}-hint`;
	const errorId = `${id}-error`;
	const describedBy =
		[hint && hintId, error && errorId].filter(Boolean).join(" ") ||
		undefined;
	const items = Children.toArray(children);
	const controlIndex = items.findIndex(isValidElement);
	const child = items[controlIndex];
	const control = items.map((item, index) =>
		index === controlIndex
			? cloneElement(item, {
					id: item.props.id || id,
					"aria-describedby":
						[item.props["aria-describedby"], describedBy]
							.filter(Boolean)
							.join(" ") || undefined,
					"aria-invalid": error ? true : item.props["aria-invalid"],
					required: item.props.required ?? (required || undefined),
				})
			: item,
	);
	const isRequired =
		required || (isValidElement(child) && child.props.required);

	return (
		<div className={cn("block", className)}>
			<label
				htmlFor={
					isValidElement(child) ? child.props.id || id : undefined
				}
				className="gdf-field-label"
			>
				{label}
				{isRequired && (
					<span
						aria-hidden="true"
						className="ml-0.5 text-[var(--risk)]"
					>
						*
					</span>
				)}
			</label>
			{control}
			{hint && (
				<span id={hintId} className="gdf-field-hint">
					{hint}
				</span>
			)}
			{error && (
				<span
					id={errorId}
					role="alert"
					className="gdf-field-hint is-error"
				>
					{error}
				</span>
			)}
		</div>
	);
}

export function TextInput({ className, ...props }) {
	return <input {...props} className={cn(base, "h-10", className)} />;
}

export const Input = forwardRef(function Input(
	{ className, type, ...props },
	ref,
) {
	return (
		<input
			type={type}
			className={cn(
				"flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
				className,
			)}
			ref={ref}
			{...props}
		/>
	);
});

export function SelectInput({ options = [], className, ...props }) {
	return (
		<select {...props} className={cn(base, "h-10 pr-8", className)}>
			{options.map((option) => (
				<option key={option.value} value={option.value}>
					{option.label}
				</option>
			))}
		</select>
	);
}

export function TextArea({ className, ...props }) {
	return (
		<textarea
			{...props}
			className={cn(
				base,
				"min-h-[88px] resize-y py-2.5 leading-relaxed",
				className,
			)}
		/>
	);
}