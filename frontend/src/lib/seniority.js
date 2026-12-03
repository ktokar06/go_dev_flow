const SENIORITY = {
	intern: { label: "Intern", className: "chip-idle" },
	junior: { label: "Junior", className: "chip-info" },
	junior_plus: { label: "Junior+", className: "chip-info" },
	middle: { label: "Middle", className: "chip-warn" },
	middle_plus: { label: "Middle+", className: "chip-warn" },
	senior: { label: "Senior", className: "chip-ok" },
	senior_plus: { label: "Senior+", className: "chip-ok" },
	lead: { label: "Lead", className: "chip-neutral" },
	staff: { label: "Staff", className: "chip-neutral" },
	principal: { label: "Principal", className: "chip-neutral" },
};

export const SENIORITY_OPTIONS = Object.entries(SENIORITY).map(
	([value, item]) => ({
		value,
		label: item.label,
	}),
);

function gradeKey(value) {
	return String(value || "")
		.toLowerCase()
		.replaceAll("+", "_plus")
		.replaceAll("-", "_")
		.replaceAll(" ", "_");
}

export function gradeLabel(value) {
	return SENIORITY[gradeKey(value)]?.label || value || "Грейд не указан";
}