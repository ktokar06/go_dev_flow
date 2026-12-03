import { apiFetch } from "api/client";
import { setWorkspaceId } from "lib/workspace-store";

export const workspacesApi = {
	list: () => apiFetch("/api/workspaces"),
	create: (type, name) =>
		apiFetch("/api/workspaces", { method: "POST", body: { type, name } }),
	rename: (id, name) =>
		apiFetch(`/api/workspaces/${id}`, { method: "PATCH", body: { name } }),
	members: (id) => apiFetch(`/api/workspaces/${id}/members`),
	specializations: (id, userId, professional_roles) =>
		apiFetch(`/api/workspaces/${id}/specializations/${userId}`, {
			method: "PATCH",
			body: { professional_roles },
		}),
	changeRole: (id, userId, role) =>
		apiFetch(`/api/workspaces/${id}/members/${userId}`, {
			method: "PATCH",
			body: { role },
		}),
	removeMember: (id, userId) =>
		apiFetch(`/api/workspaces/${id}/members/${userId}`, {
			method: "DELETE",
		}),
	invites: (id) => apiFetch(`/api/workspaces/${id}/invites`),
	invite: (id, body) =>
		apiFetch(`/api/workspaces/${id}/invites`, { method: "POST", body }),
	revoke: (id, inviteId) =>
		apiFetch(`/api/workspaces/${id}/invites/${inviteId}`, {
			method: "DELETE",
		}),
	async select(id) {
		await apiFetch(`/api/workspaces/${id}/select`, { method: "POST" });
		setWorkspaceId(id);
		window.location.assign("/dashboard");
	},
};