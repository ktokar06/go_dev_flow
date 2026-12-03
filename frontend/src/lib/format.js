import { format, parseISO } from "lib/dates";

export const asItems = (res) => (Array.isArray(res) ? res : (res?.items ?? []));

export function initials(name = "") {
	const parts = String(name || "")
		.trim()
		.split(/\s+/)
		.filter((part) => part && !/^(jr\.?|sr\.?|II|III|IV)$/i.test(part));
	const segmenter = new Intl.Segmenter("ru", { granularity: "grapheme" });
	const value = (parts.length > 1 ? [parts[0], parts.at(-1)] : parts)
		.map((part) => [...segmenter.segment(part)][0]?.segment || "")
		.join("")
		.toUpperCase();
	return value || "?";
}

export function formatDate(value, pattern = "d MMM yyyy") {
	if (!value) return "-";
	const date = typeof value === "string" ? parseISO(value) : new Date(value);
	if (Number.isNaN(date.getTime())) return "-";
	return format(date, pattern);
}

export function relativeTime(value) {
	if (!value) return "-";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "-";
	const diff = Math.round((date.getTime() - Date.now()) / 60000);
	if (Math.abs(diff) < 1) return "только что";
	const formatter = new Intl.RelativeTimeFormat("ru", { numeric: "auto" });
	if (Math.abs(diff) < 60) return formatter.format(diff, "minute");
	if (Math.abs(diff) < 1440)
		return formatter.format(Math.round(diff / 60), "hour");
	if (Math.abs(diff) < 10080)
		return formatter.format(Math.round(diff / 1440), "day");
	return formatDate(value);
}

export const formatNumber = (value) =>
	new Intl.NumberFormat("ru", { maximumFractionDigits: 1 }).format(
		Number.isFinite(Number(value)) ? Number(value) : 0,
	);

export const ratio = (part, total) =>
	total ? Math.round((part / total) * 100) : 0;