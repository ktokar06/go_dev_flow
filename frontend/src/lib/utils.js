function classes(value) {
	if (!value) return "";
	if (typeof value === "string" || typeof value === "number")
		return String(value);
	if (Array.isArray(value))
		return value.map(classes).filter(Boolean).join(" ");
	return Object.keys(value)
		.filter((key) => value[key])
		.join(" ");
}

export function cn(...inputs) {
	return classes(inputs);
}