let csrfToken = "";

try {
	window.localStorage.removeItem("godevflow_token");
} catch {}

export const getCSRFToken = () => csrfToken;

export function setCSRFToken(value) {
	csrfToken = value || "";
}

export function clearToken() {
	csrfToken = "";

	try {
		window.localStorage.removeItem("godevflow_token");
	} catch {}
}

export function notifySessionChanged() {
	try {
		window.localStorage.setItem(
			"godevflow_session_changed",
			String(Date.now()),
		);
	} catch {}
}