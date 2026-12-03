import { apiFetch } from "api/client";
import { getWorkspaceId } from "lib/workspace-store";

const pending = new Map();

export async function releaseAction(id, action, body) {
	const key = `${getWorkspaceId()}:${id}:${action}:${JSON.stringify(body || {})}`;
	const idempotent = action === "deploy" || action === "rollback";
	if (idempotent && !pending.has(key)) pending.set(key, crypto.randomUUID());
	try {
		const result = await apiFetch(`/api/releases/${id}/${action}`, {
			method: "POST",
			body,
			headers: idempotent ? { "Idempotency-Key": pending.get(key) } : {},
		});
		pending.delete(key);
		return result;
	} catch (error) {
		if (error.status && error.status < 500 && error.status !== 409)
			pending.delete(key);
		throw error;
	}
}