// Temporary restrictions from the local API audit. Re-enable after backend fixes
// and regression checks, not through client-side role changes.
export const DEVELOPMENT_MESSAGE = "Данный функционал в разработке";

export function unavailableWrite(entity, method, data = {}) {
	if (["TaskHistory", "DefectHistory", "ReleaseHistory", "TeamCheckin", "TaskWorklog", "ReleaseWorklog"].includes(entity)) return true;
	if (entity === "Task" && method === "PATCH") return true;
	if (entity === "Task" && data.parent_id) return true;
	return false;
}
