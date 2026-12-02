export function repositoryAddress(value) {
	let url;
	try { url = new URL(value.trim()); } catch { throw new Error("Укажите полный URL репозитория, например https://github.com/owner/repository."); }
	const parts = url.pathname.split("/").filter(Boolean);
	if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash || parts.length < 2) {
		throw new Error("Укажите HTTP(S)-ссылку на репозиторий без пароля и параметров.");
	}
	if (url.hostname === "github.com" && parts.length !== 2) throw new Error("Укажите ссылку на репозиторий GitHub, а не на файл или ветку.");
	url.pathname = url.pathname.replace(/\/+$/, "").replace(/\.git$/, "");
	return url.href;
}

// Project.repo is a text field in the current API. A single legacy URL remains
// valid; multiple URLs are stored on separate lines, without a schema change.
export function projectRepositories(value) {
	if (typeof value !== "string") return [];
	return [...new Set(value.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
		try { return repositoryAddress(line); } catch { return line; }
	}))];
}

export function repositoryLabel(address) {
	try { return new URL(address).pathname.replace(/^\//, ""); } catch { return address; }
}

export const DUPLICATE_REPOSITORY_MESSAGE = "Данный проект уже добавлен";

export function hasRepository(existing, address) {
	const identity = value => {
		const url = new URL(repositoryAddress(value));
		return url.hostname === "github.com" ? url.href.toLowerCase() : url.href;
	};
	let candidate;
	try { candidate = identity(address); } catch { return false; }
	return projectRepositories(existing).some(value => {
		try { return identity(value) === candidate; } catch { return false; }
	});
}

export function appendRepository(existing, address) {
	const url = repositoryAddress(address);
	const repositories = projectRepositories(existing);
	if (hasRepository(existing, url)) throw new Error(DUPLICATE_REPOSITORY_MESSAGE);
	return [...repositories, url].join("\n");
}
