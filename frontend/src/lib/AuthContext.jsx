import {
	createContext,
	useContext,
	useEffect,
	useMemo,
	useSyncExternalStore,
} from "react";
import {
	getSession,
	subscribeSession,
	loadSession,
	setSession,
} from "lib/session-store";
import { auth } from "api/auth";
import { clearToken } from "lib/auth-store";
import { setWorkspaceId } from "lib/workspace-store";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
	const session = useSyncExternalStore(subscribeSession, getSession);
	useEffect(() => {
		if (getSession().pending) void loadSession();
	}, []);
	useEffect(() => {
		const changed = (event) => {
			if (event.key === "godevflow_session_changed") {
				setWorkspaceId(null);
				window.location.reload();
			}
		};
		const expired = () => {
			clearToken();
			setWorkspaceId(null);
			window.location.assign("/login");
		};
		window.addEventListener("storage", changed);
		window.addEventListener("godevflow-session-expired", expired);
		return () => {
			window.removeEventListener("storage", changed);
			window.removeEventListener("godevflow-session-expired", expired);
		};
	}, []);

	const value = useMemo(
		() => ({
			user: session.user,
			isAuthenticated: !!session.user,
			isLoadingAuth: session.pending,
			authError: session.error,
			refresh: loadSession,
			setUser: setSession,
			logout: async () => {
				await auth.logout();
				setSession(null);
				if (typeof window !== "undefined") window.location.assign("/");
			},
		}),
		[session],
	);

	return (
		<AuthContext.Provider value={value}>{children}</AuthContext.Provider>
	);
}

export function useAuth() {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
	return ctx;
}