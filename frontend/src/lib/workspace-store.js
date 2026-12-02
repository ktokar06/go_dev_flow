const KEY = "godevflow_workspace";

export function getWorkspaceId() {
	try {
		return window.sessionStorage.getItem(KEY) || "";
	} catch {
		return "";
	}
}

export function setWorkspaceId(id) {
	try {
		if (id) window.sessionStorage.setItem(KEY, id);
		else window.sessionStorage.removeItem(KEY);
	} catch {
		return;
	}
}
