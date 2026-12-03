import { apiFetch, API_PREFIX } from "api/client";
import { clearToken, setCSRFToken, notifySessionChanged } from "lib/auth-store";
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
	const integrations = workspace
		? await apiFetch(`${API_PREFIX}/config/integrations`).catch(
				(reason) => {
					if (reason.status === 401) throw reason;
					return { items: [] };
				},
			)
		: { items: [] };
	return {
		...account,
		platform_role: account.role,
		role: ["owner", "admin"].includes(workspace?.role)
			? "admin"
			: workspace?.professional_role || "member",
		workspace_role: workspace?.role,
		professional_role: workspace?.professional_role,
		professional_roles: workspace?.professional_roles || [],
		member_id: workspace?.member_id,
		integration_sources: (integrations.items || [])
			.filter((item) => item.permissions?.read)
			.map((item) => item.integration_key),
		workspace,
		workspaces,
	};
}

export const auth = {
	async me() {
		const account = await apiFetch(`${API_PREFIX}/auth/me`);
		setCSRFToken(account.csrf_token);
		return loadSession(account);
	},

	async login({ email, password }) {
		const res = await apiFetch(`${API_PREFIX}/auth/login`, {
			method: "POST",
			body: { email, password },
		});
		setCSRFToken(res.csrf_token);
		notifySessionChanged();
		setWorkspaceId(null);
		return loadSession(res.user);
	},

	async register({
		email,
		password,
		full_name,
		invite_token,
		workspace_type,
		company_name,
	}) {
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
		setCSRFToken(res.csrf_token);
		notifySessionChanged();
		setWorkspaceId(res.workspace?.id);
		return loadSession(res.user);
	},

	async changePassword({ current, next }) {
		await apiFetch(`${API_PREFIX}/auth/change-password`, {
			method: "POST",
			body: { current, next },
		});
		clearToken();
		notifySessionChanged();
		setWorkspaceId(null);
		window.location.assign("/login");
	},

	async logout() {
		await apiFetch(`${API_PREFIX}/auth/logout`, { method: "POST" });
		setWorkspaceId(null);
		clearToken();
		notifySessionChanged();
	},
};