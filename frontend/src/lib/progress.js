const TASK_STAGE = {
	backlog: 0,
	todo: 15,
	in_progress: 45,
	review: 70,
	testing: 88,
	done: 100,
};

export const taskProgress = (task) => TASK_STAGE[task?.status] ?? 0;

export const progressTone = (value, bad = false) => {
	if (bad) return "risk";
	if (value >= 100) return "ok";
	if (value >= 50) return "warn";
	return "neutral";
};