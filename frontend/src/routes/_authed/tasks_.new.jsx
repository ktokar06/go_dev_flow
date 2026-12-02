import { defineRoute } from "lib/navigation";
import QuickCreate from "components/workitem/QuickCreate";
import { Route as list } from "./tasks/index";

export const Route = defineRoute("/_authed/tasks_/new")({
	head: () => ({ meta: [{ title: "Новая задача — GoDevFlow" }] }),
	component: NewTask,
});

function NewTask() {
	const { project_id } = Route.useSearch();
	const List = list.component;
	return (
		<>
			<List />
			<QuickCreate entity="Task" initial={{ project_id }} />
		</>
	);
}
