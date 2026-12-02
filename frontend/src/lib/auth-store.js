const TOKEN_KEY = "godevflow_token";

const isBrowser = typeof window !== "undefined";

export function getToken() {
	if (!isBrowser) return null;
	try {
		return window.localStorage.getItem(TOKEN_KEY);
	} catch {
		return null;
	}
}

export function setToken(token) {
	if (!isBrowser) return;
	try {
		if (token) window.localStorage.setItem(TOKEN_KEY, token);
		else window.localStorage.removeItem(TOKEN_KEY);
	} catch {
		return;
	}
}

export function clearToken() {
	setToken(null);
}
