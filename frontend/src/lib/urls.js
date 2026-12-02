export function internalHref(value, fallback = "/dashboard") {
	if (
		typeof value !== "string" ||
		!value.startsWith("/") ||
		value.startsWith("//") ||
		/[\\\s]/.test(value)
	)
		return fallback;
	const url = new URL(value, "https://godevflow.invalid");
	return url.origin === "https://godevflow.invalid"
		? `${url.pathname}${url.search}${url.hash}`
		: fallback;
}

export function externalHref(value) {
	try {
		const url = new URL(value);
		return ["https:", "http:"].includes(url.protocol) ? url.href : null;
	} catch {
		return null;
	}
}
