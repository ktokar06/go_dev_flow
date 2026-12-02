import { auth } from "api/auth";
import { clearToken } from "lib/auth-store";
import { setWorkspaceId } from "lib/workspace-store";

let state = { user: null, error: null, pending: true };
let request;
let generation = 0;
const listeners = new Set();

export const getSession = () => state;
export function subscribeSession(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
function publish(next) {
	state = next;
	listeners.forEach((listener) => listener());
}
export function setSession(user) {
	generation++;
	request = null;
	publish({ user, error: null, pending: false });
}
export function loadSession() {
	if (request) return request;
	if (!auth.hasToken()) {
		setSession(null);
		return Promise.resolve(null);
	}
	const version = ++generation;
	publish({ ...state, error: null, pending: true });
	request = auth
		.me()
		.then((user) => {
			if (version === generation) publish({ user, error: null, pending: false });
			return user;
		})
		.catch((error) => {
			if (version !== generation) return null;
			if (error?.status === 401) {
				clearToken();
				setWorkspaceId(null);
				publish({ user: null, error: null, pending: false });
			} else publish({ user: null, error, pending: false });
			return null;
		})
		.finally(() => {
			if (version === generation) request = null;
		});
	return request;
}
