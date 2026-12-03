import { createFileSignedUrl, uploadPrivateFile } from "api/files";

export function formatSize(bytes) {
	if (!bytes) return "";
	const units = ["Б", "КБ", "МБ", "ГБ"];
	let value = bytes;
	let index = 0;
	while (value >= 1024 && index < units.length - 1) {
		value /= 1024;
		index += 1;
	}
	return `${Math.round(value * 10) / 10} ${units[index]}`;
}

export async function uploadFiles(fileList) {
	const files = Array.from(fileList || []);
	const uploaded = [];
	for (const file of files) {
		const { file_uri } = await uploadPrivateFile(file);
		uploaded.push({
			name: file.name,
			path: file.webkitRelativePath || file.name,
			file_uri,
			size: file.size,
			mime: file.type || "",
		});
	}
	return uploaded;
}

async function signedUrl(fileUri) {
	return createFileSignedUrl(fileUri);
}

export async function openAttachment(attachment) {
	const url = await signedUrl(attachment.file_uri);
	window.open(url, "_blank", "noopener,noreferrer");
	window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadAttachment(attachment) {
	const url = await signedUrl(attachment.file_uri);
	const link = document.createElement("a");
	link.href = url;
	link.download = attachment.name || "file";
	link.rel = "noopener";
	document.body.appendChild(link);
	link.click();
	link.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadAll(attachments) {
	for (const attachment of attachments) {
		await downloadAttachment(attachment);
		await new Promise((resolve) => setTimeout(resolve, 350));
	}
}

const folderOf = (path = "") => (path.includes("/") ? path.split("/")[0] : "");

export function groupByFolder(attachments = []) {
	const groups = new Map();
	attachments.forEach((attachment) => {
		const folder = folderOf(attachment.path || attachment.name || "");
		if (!groups.has(folder)) groups.set(folder, []);
		groups.get(folder).push(attachment);
	});
	return Array.from(groups, ([folder, items]) => ({ folder, items }));
}

export const relativeName = (attachment) => {
	const path = attachment.path || "";
	return path.includes("/")
		? path.split("/").slice(1).join("/")
		: attachment.name;
};