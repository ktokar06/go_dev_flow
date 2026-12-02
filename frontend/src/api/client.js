import { getToken } from "lib/auth-store";
import { getWorkspaceId } from "lib/workspace-store";
import { writableFields } from "api/entity-fields";
import { DEVELOPMENT_MESSAGE, unavailableWrite } from "lib/feature-availability";

export const API_BASE = process.env.REACT_APP_API_BASE_URL || "";
export const API_PREFIX = "/api";

export function sessionHeaders() {
	const token = getToken();
	const workspace = getWorkspaceId();
	return {
		...(token ? { Authorization: `Bearer ${token}` } : {}),
		...(workspace ? { "X-Workspace-ID": workspace } : {}),
	};
}

class ApiError extends Error {
	constructor(message, { status, data } = {}) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.data = data;
	}
}

function pluralize(word) {
	if (/y$/.test(word)) return word.replace(/y$/, "ies");
	if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
	return `${word}s`;
}

function kebab(name) {
	return name
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
		.toLowerCase();
}

const ENTITY_PATHS = {
	TaskHistory: "task-history",
	DefectHistory: "defect-history",
	ReleaseHistory: "release-history",
	TaskWorklog: "task-worklog",
	ReleaseWorklog: "release-worklog",
};

function entityPath(entityName) {
	if (ENTITY_PATHS[entityName]) return ENTITY_PATHS[entityName];
	const parts = kebab(entityName).split("-");
	parts[parts.length - 1] = pluralize(parts[parts.length - 1]);
	return parts.join("-");
}

function buildQuery(params = {}) {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === null || value === "") continue;
		search.set(key, Array.isArray(value) ? value.join(",") : String(value));
	}
	const qs = search.toString();
	return qs ? `?${qs}` : "";
}

export async function apiFetch(path, { method = "GET", body, headers, signal } = {}) {
	const res = await fetch(`${API_BASE}${path}`, {
		method,
		headers: {
			Accept: "application/json",
			...(body !== undefined ? { "Content-Type": "application/json" } : {}),
			...sessionHeaders(),
			...headers,
		},
		body: body !== undefined ? JSON.stringify(body) : undefined,
		signal,
	});

	if (res.status === 204) return null;

	const text = await res.text();
	let data = null;
	if (text) {
		try {
			data = JSON.parse(text);
		} catch {
			data = text;
		}
	}

	if (!res.ok) {
		if (res.status === 401 && !path.startsWith("/api/auth/") && typeof window !== "undefined") {
			window.dispatchEvent(new Event("godevflow-session-expired"));
		}
		const envelope = data && typeof data.error === "object" ? data.error : null;
		const message =
			envelope?.message ||
			data?.message ||
			(typeof data?.error === "string" ? data.error : "") ||
			res.statusText ||
			"Request failed";
		throw new ApiError(message, { status: res.status, data });
	}
	return data;
}

const asList = (res) => (Array.isArray(res) ? res : (res?.items ?? []));

function makeEntity(entityName) {
	const base = `${API_PREFIX}/${entityPath(entityName)}`;
	const listAll = async (filter, sort, limit, signal) => {
		const items = [];
		let page = 1;
		while (true) {
			const result = await apiFetch(
				`${base}${buildQuery({ ...filter, sort, limit, page, page_size: limit })}`,
				{ signal },
			);
			const batch = asList(result);
			items.push(...batch);
			if (
				Array.isArray(result) ||
				!batch.length ||
				!Number.isFinite(result?.total) ||
				items.length >= result.total
			)
				return items;
			page++;
		}
	};
	return {
		async list(sort = "-created_date", limit = 300, { signal } = {}) {
			return listAll({}, sort, limit, signal);
		},
		async filter(filter = {}, { sort = "-created_date", limit = 300, signal } = {}) {
			return listAll(filter, sort, limit, signal);
		},
		async count(filter = {}) {
			const res = await apiFetch(`${base}/count${buildQuery(filter)}`);
			return typeof res === "number" ? res : (res?.count ?? 0);
		},
		get(id, { signal } = {}) {
			return apiFetch(`${base}/${encodeURIComponent(id)}`, { signal });
		},
		create(data) {
			if (unavailableWrite(entityName, "POST", data)) return Promise.reject(new ApiError(DEVELOPMENT_MESSAGE, { status: 501 }));
			return apiFetch(base, { method: "POST", body: writableFields(entityName, data) });
		},
		update(id, data) {
			if (unavailableWrite(entityName, "PATCH", data)) return Promise.reject(new ApiError(DEVELOPMENT_MESSAGE, { status: 501 }));
			return apiFetch(`${base}/${encodeURIComponent(id)}`, {
				method: "PATCH",
				body: writableFields(entityName, data),
			});
		},
		delete(id) {
			return apiFetch(`${base}/${encodeURIComponent(id)}`, { method: "DELETE" });
		},
	};
}

export const entities = new Proxy(
	{},
	{
		get(cache, name) {
			if (typeof name !== "string") return undefined;
			if (!cache[name]) {
				cache[name] = makeEntity(name);
			}
			return cache[name];
		},
	},
);

export const api = { entities, fetch: apiFetch };
