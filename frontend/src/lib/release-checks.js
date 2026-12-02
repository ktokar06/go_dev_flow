const labels = {
	documentation: "Документация",
	critical_defects: "Критические дефекты",
	test_runs: "Тестовые прогоны",
	code_review: "Code Review",
	ci: "CI-сборка",
	approval: "Согласование",
};

export function releaseChecks(release) {
	const checks = release?.gate_checks || {};
	if (Array.isArray(checks)) return checks;
	return Object.entries(checks).map(([key, passed]) => ({
		label: labels[key] || key,
		status: passed ? "passed" : "failed",
		detail: passed ? "Проверка пройдена" : "Требует внимания",
	}));
}
