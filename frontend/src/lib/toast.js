let messages = [];
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

export const getToasts = () => messages;
export function subscribeToasts(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function dismissToast(id) {
	messages = messages.filter((message) => message.id !== id);
	emit();
}

function show(kind, text, options = {}) {
	const id = crypto.randomUUID();
	messages = [...messages, { id, kind, text, ...options }];
	emit();
	return id;
}
export const toast = {
	success: (text, options) => show("success", text, options),
	error: (text, options) => show("error", text, options),
	message: (text, options) => show("message", text, options),
};