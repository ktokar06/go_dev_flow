import { createRecord, updateRecord } from "lib/records";

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const entry = (author, text) => ({
	id: uid(),
	author: author || "Участник команды",
	text,
	created_at: new Date().toISOString(),
});

const workEntry = (author, { hours, note, date }) => ({
	id: uid(),
	author: author || "Участник команды",
	hours: Number(hours) || 0,
	note: note || "",
	date: date || new Date().toISOString().slice(0, 10),
});

export async function patchRecord(entity, record, patch, note, author) {
	const next = { ...patch };
	if (note) next.history = [...(record.history || []), entry(author, note)];
	await updateRecord(entity, record.id, next);
}

export async function addComment(entity, record, author, text) {
	await createRecord(`${entity}Comment`, {
		[`${entity.toLowerCase()}_id`]: record.id,
		body: text,
	});
}

export async function addWorklog(entity, record, author, payload) {
	const item = workEntry(author, payload);
	await createRecord(`${entity}Worklog`, {
		[`${entity.toLowerCase()}_id`]: record.id,
		hours: item.hours,
		note: item.note,
		work_date: item.date,
	});
}

export const totalHours = (worklog = []) =>
	worklog.reduce((sum, item) => sum + (Number(item.hours) || 0), 0);
