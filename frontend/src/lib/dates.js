export function parseISO(value) {
	if (typeof value !== "string") return new Date(NaN);
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (!match) return new Date(value);
	const [, year, month, day] = match.map(Number);
	const date = new Date(year, month - 1, day);
	return date.getFullYear() === year &&
		date.getMonth() === month - 1 &&
		date.getDate() === day
		? date
		: new Date(NaN);
}

export const isValid = (date) =>
	date instanceof Date && Number.isFinite(date.getTime());
const asDate = (value) =>
	typeof value === "string" ? parseISO(value) : new Date(value);
export const startOfMonth = (value) => {
	const date = asDate(value);
	return new Date(date.getFullYear(), date.getMonth(), 1);
};
export const endOfMonth = (value) => {
	const date = asDate(value);
	return new Date(date.getFullYear(), date.getMonth() + 1, 0);
};

export function addMonths(value, count) {
	const date = asDate(value);
	const day = date.getDate();
	date.setDate(1);
	date.setMonth(date.getMonth() + count);
	date.setDate(Math.min(day, endOfMonth(date).getDate()));
	return date;
}
export const subMonths = (value, count) => addMonths(value, -count);
export function startOfWeek(value, { weekStartsOn = 1 } = {}) {
	const date = asDate(value);
	date.setHours(0, 0, 0, 0);
	date.setDate(date.getDate() - ((date.getDay() - weekStartsOn + 7) % 7));
	return date;
}

export function endOfWeek(value, options) {
	const date = startOfWeek(value, options);
	date.setDate(date.getDate() + 6);
	return date;
}

export function eachDayOfInterval({ start, end }) {
	const days = [];
	const date = asDate(start);
	for (; date <= end; date.setDate(date.getDate() + 1))
		days.push(new Date(date));
	return days;
}
export const isSameMonth = (a, b) =>
	a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
export const isSameDay = (a, b) =>
	isSameMonth(a, b) && a.getDate() === b.getDate();

export function format(value, pattern) {
	const date = asDate(value);
	if (!isValid(date)) return "-";
	const pad = (number) => String(number).padStart(2, "0");
	const month = (style) =>
		new Intl.DateTimeFormat("ru", { day: "numeric", month: style })
			.formatToParts(date)
			.find((part) => part.type === "month").value;
	const tokens = {
		yyyy: String(date.getFullYear()),
		MM: pad(date.getMonth() + 1),
		dd: pad(date.getDate()),
		d: String(date.getDate()),
		HH: pad(date.getHours()),
		mm: pad(date.getMinutes()),
		ss: pad(date.getSeconds()),
		MMM: month("short"),
		MMMM: month("long"),
		LLLL: new Intl.DateTimeFormat("ru", { month: "long" }).format(date),
		EEEE: new Intl.DateTimeFormat("ru", { weekday: "long" }).format(date),
	};
	return pattern.replace(
		/yyyy|LLLL|MMMM|MMM|MM|dd|HH|mm|ss|EEEE|d/g,
		(token) => tokens[token],
	);
}