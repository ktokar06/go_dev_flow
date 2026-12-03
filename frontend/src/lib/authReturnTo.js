const AUTH_PAGES = new Set([
	"/login",
	"/register",
	"/forgot-password",
	"/reset-password",
]);

export function safeReturnTo(search) {
	if (typeof window === "undefined") return "/dashboard";
	const params =
		typeof search === "string"
			? new URLSearchParams(search)
			: new URLSearchParams(search ?? window.location.search);
	const raw =
		typeof search === "object" && search?.returnTo
			? search.returnTo
			: params.get("returnTo");
	return sanitizeReturnTo(raw);
}

function sanitizeReturnTo(raw) {
	if (!raw || typeof window === "undefined") return "/dashboard";
	try {
		const url = new URL(raw, window.location.origin);
		if (url.origin !== window.location.origin) return "/dashboard";
		if (AUTH_PAGES.has(url.pathname.replace(/\/+$/, "") || "/"))
			return "/dashboard";
		const path = url.pathname + url.search;
		if (
			!path.startsWith("/") ||
			path.startsWith("//") ||
			path.includes("\\")
		)
			return "/dashboard";
		return path;
	} catch {
		return "/dashboard";
	}
}