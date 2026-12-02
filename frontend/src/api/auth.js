import { apiFetch, API_PREFIX } from "api/client";
import { clearToken, getToken, setToken } from "lib/auth-store";
import { getWorkspaceId, setWorkspaceId } from "lib/workspace-store";

async function loadSession(account) {
	const result = await apiFetch(`${API_PREFIX}/workspaces`);
	const workspaces = result.items || [];
	const workspace =
		workspaces.find((item) => item.id === getWorkspaceId()) ||
		workspaces.find((item) => item.id === result.active_workspace_id) ||
		workspaces[0] ||
		null;
	setWorkspaceId(workspace?.id);
	return {
		...account,
		platform_role: account.role,
		role: ["owner", "admin"].includes(workspace?.role)
			? "admin"
			: workspace?.professional_role || "member",
		workspace_role: workspace?.role,
		professional_role: workspace?.professional_role,
		member_id: workspace?.member_id,
		workspace,
		workspaces,
	};
}

export const auth = {
	hasToken() {
		return !!getToken();
	},

	async me() {
		return loadSession(await apiFetch(`${API_PREFIX}/auth/me`));
	},

	async login({ email, password }) {
		const res = await apiFetch(`${API_PREFIX}/auth/login`, {
			method: "POST",
			body: { email, password },
		});
		if (res?.token) setToken(res.token);
		setWorkspaceId(null);
		return loadSession(res.user);
	},

	async register({ email, password, full_name, invite_token, workspace_type, company_name }) {
		const res = await apiFetch(`${API_PREFIX}/auth/register`, {
			method: "POST",
			body: {
				email,
				password,
				full_name,
				invite_token,
				...(invite_token ? {} : { workspace_type, company_name }),
			},
		});
		if (res?.token) setToken(res.token);
		setWorkspaceId(res.workspace?.id);
		return loadSession(res.user);
	},

	async changePassword({ current, next }) {
		await apiFetch(`${API_PREFIX}/auth/change-password`, {
			method: "POST",
			body: { current, next },
		});
		clearToken();
		setWorkspaceId(null);
		window.location.assign("/login");
	},

	async logout() {
		setWorkspaceId(null);
		try {
			await apiFetch(`${API_PREFIX}/auth/logout`, { method: "POST" });
		} catch {
			clearToken();
			return;
		}
		clearToken();
	},
};
