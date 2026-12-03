import { API_BASE, API_PREFIX, sessionHeaders } from "api/client";

export async function uploadPrivateFile(file) {
	const form = new FormData();
	form.append("file", file);
	const res = await fetch(`${API_BASE}${API_PREFIX}/files`, {
		credentials: "include",
		method: "POST",
		headers: sessionHeaders(),
		body: form,
	});
	if (!res.ok) throw new Error(`Upload failed (${res.status})`);
	return res.json();
}

export async function createFileSignedUrl(fileUri) {
	const res = await fetch(
		`${API_BASE}${API_PREFIX}/files/${encodeURIComponent(fileUri)}`,
		{
			credentials: "include",
			headers: sessionHeaders(),
		},
	);
	if (!res.ok) throw new Error(`Could not resolve file URL (${res.status})`);
	return URL.createObjectURL(await res.blob());
}