function source(address) {
	const url = new URL(address);
	const parts = url.pathname
		.replace(/\.git\/?$/, "")
		.split("/")
		.filter(Boolean);
	if (url.hostname === "github.com" && parts.length === 2)
		return {
			kind: "github",
			base: `https://api.github.com/repos/${parts.map(encodeURIComponent).join("/")}`,
		};
	if (
		url.hostname === "gitlab.com" &&
		parts.length >= 2 &&
		!parts.includes("-")
	)
		return {
			kind: "gitlab",
			base: `https://gitlab.com/api/v4/projects/${encodeURIComponent(parts.join("/"))}`,
		};
	throw new Error(
		"Просмотр внутри приложения доступен для публичных репозиториев github.com и gitlab.com. Для этого Git-сервера пока поддерживается только привязка адреса.",
	);
}

async function json(url, signal) {
	const response = await fetch(url, {
		signal,
		credentials: "omit",
		referrerPolicy: "no-referrer",
		headers: { Accept: "application/json" },
	});
	if (!response.ok) {
		if (response.status === 404)
			throw new Error(
				"Репозиторий или ветка не найдены. Проверьте ссылку и публичный доступ.",
			);
		if ([403, 429].includes(response.status))
			throw new Error("Git-сервис ограничил запросы. Попробуйте позже.");
		throw new Error(`Не удалось загрузить файлы: HTTP ${response.status}.`);
	}
	return response.json();
}

function text(content, size) {
	if (size > 1024 * 1024)
		throw new Error("Файл больше 1 МБ. Откройте его на Git-сервере.");
	const bytes = Uint8Array.from(
		atob(content.replace(/\s/g, "")),
		(character) => character.charCodeAt(0),
	);
	if (bytes.includes(0))
		throw new Error("Двоичный файл: текстовый просмотр недоступен.");
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	} catch {
		throw new Error("Файл не в UTF-8. Откройте его на Git-сервере.");
	}
}

export async function repositoryEntries(address, path, branch, signal) {
	const repo = source(address);
	if (repo.kind === "github") {
		const query = branch ? `?ref=${encodeURIComponent(branch)}` : "";
		const data = await json(
			`${repo.base}/contents/${path.split("/").map(encodeURIComponent).join("/")}${query}`,
			signal,
		);
		if (!Array.isArray(data))
			throw new Error("Ожидалась папка репозитория.");
		return {
			items: data.map((item) => ({
				name: item.name,
				path: item.path,
				type: item.type,
				size: item.size,
			})),
			truncated: data.length >= 1000,
		};
	}
	const query = new URLSearchParams({
		path,
		per_page: "100",
		...(branch ? { ref: branch } : {}),
	});
	const items = [];
	for (let page = 1; page <= 10; page++) {
		query.set("page", String(page));
		const data = await json(
			`${repo.base}/repository/tree?${query}`,
			signal,
		);
		items.push(
			...data.map((item) => ({
				name: item.name,
				path: item.path,
				type:
					item.type === "tree"
						? "dir"
						: item.type === "blob"
							? "file"
							: item.type,
			})),
		);
		if (data.length < 100) return { items, truncated: false };
	}
	return { items, truncated: true };
}

export async function repositoryFile(address, item, branch, signal) {
	if (item.size > 1024 * 1024)
		throw new Error("Файл больше 1 МБ. Откройте его на Git-сервере.");
	const repo = source(address);
	const url =
		repo.kind === "github"
			? `${repo.base}/contents/${item.path.split("/").map(encodeURIComponent).join("/")}${branch ? `?ref=${encodeURIComponent(branch)}` : ""}`
			: `${repo.base}/repository/files/${encodeURIComponent(item.path)}?ref=${encodeURIComponent(branch || "HEAD")}`;
	const data = await json(url, signal);
	if (data.encoding !== "base64" || typeof data.content !== "string")
		throw new Error(
			"Содержимое файла недоступно для текстового просмотра.",
		);
	return text(data.content, data.size);
}

export async function repositoryBranches(address, page, signal) {
	const repo = source(address);
	const data = await json(
		`${repo.base}/${repo.kind === "github" ? "branches" : "repository/branches"}?per_page=100&page=${page}`,
		signal,
	);
	return { names: data.map((item) => item.name), more: data.length === 100 };
}

export async function repositoryDefaultBranch(address, signal) {
	const repo = source(address);
	const data = await json(repo.base, signal);
	return data.default_branch;
}

export async function repositoryCommits(address, branch, page, signal) {
	const repo = source(address);
	const query = new URLSearchParams({
		per_page: "20",
		page: String(page),
		...(branch
			? { [repo.kind === "github" ? "sha" : "ref_name"]: branch }
			: {}),
	});
	const data = await json(
		`${repo.base}/${repo.kind === "github" ? "commits" : "repository/commits"}?${query}`,
		signal,
	);
	return {
		more: data.length === 20,
		items: data.map((item) =>
			repo.kind === "github"
				? {
						id: item.sha,
						message: item.commit.message,
						author: item.commit.author?.name,
						date: item.commit.author?.date,
						url: item.html_url,
					}
				: {
						id: item.id,
						message: item.message,
						author: item.author_name,
						date: item.committed_date,
						url: item.web_url,
					},
		),
	};
}

export async function repositoryCommit(address, id, page, signal) {
	const repo = source(address);
	const commitId = encodeURIComponent(id);
	if (repo.kind === "github") {
		const data = await json(
			`${repo.base}/commits/${commitId}?per_page=100&page=${page}`,
			signal,
		);
		return {
			id: data.sha,
			message: data.commit.message,
			author: data.commit.author?.name,
			date: data.commit.author?.date,
			more: data.files?.length === 100,
			files: (data.files || []).map((file) => ({
				path: file.filename,
				previous: file.previous_filename,
				status: file.status,
				patch: file.patch,
				additions: file.additions,
				deletions: file.deletions,
			})),
		};
	}
	const [data, diff] = await Promise.all([
		json(`${repo.base}/repository/commits/${commitId}`, signal),
		json(
			`${repo.base}/repository/commits/${commitId}/diff?per_page=100&page=${page}`,
			signal,
		),
	]);
	return {
		id: data.id,
		message: data.message,
		author: data.author_name,
		date: data.committed_date,
		more: diff.length === 100,
		files: diff.map((file) => ({
			path: file.new_path,
			previous: file.renamed_file ? file.old_path : null,
			status: file.deleted_file
				? "removed"
				: file.new_file
					? "added"
					: file.renamed_file
						? "renamed"
						: "modified",
			patch: file.diff,
		})),
	};
}