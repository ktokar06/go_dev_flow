import { defineRoute as createFileRoute } from "lib/navigation";
import CreatePage from "components/common/CreatePage";
import RunDialog from "components/testing/RunDialog";
import { useCollection } from "hooks/useCollection";

export const Route = createFileRoute("/_authed/testing_/runs/new")({
	head: () => ({ meta: [{ title: "Новый прогон — GoDevFlow" }] }),
	component: NewRun,
});
function NewRun() {
	const { items: projects } = useCollection("Project", { sort: "name" });
	return (
		<CreatePage
			title="Записать прогон"
			back="/testing"
			search={{ tab: "runs" }}
			projects={projects}
		>
			{RunDialog}
		</CreatePage>
	);
}
