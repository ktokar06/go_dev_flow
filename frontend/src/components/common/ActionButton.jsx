import { cn } from "lib/utils";

const VARIANTS = {
	primary: "ds-btn-primary",
	default: "ds-btn-primary",
	outline: "ds-btn-default",
	secondary: "ds-btn-default",
	ghost: "ds-btn-subtle",
	danger: "ds-btn-danger",
	destructive: "ds-btn-danger",
};

export default function ActionButton({
	variant = "primary",
	size = "md",
	className,
	...props
}) {
	return (
		<button
			type="button"
			{...props}
			className={cn(
				"ds-btn",
				size === "icon" && "ds-btn-icon",
				VARIANTS[variant] || VARIANTS.primary,
				className,
			)}
		/>
	);
}