import { defineRoute as createFileRoute } from "lib/navigation";
import CreatePage from "components/common/CreatePage";
import ReleaseDialog from "components/releases/ReleaseDialog";
import { useCollection } from "hooks/useCollection";

export const Route = createFileRoute("/_authed/releases_/new")({
	head: () => ({ meta: [{ title: "Новый релиз — GoDevFlow" }] }),
	component: NewRelease,
});
function NewRelease() {
	const { items: projects } = useCollection("Project", { sort: "name" });
	return (
		<CreatePage
			title="Новый релиз"
			back="/releases"
			permission="manage_releases"
			projects={projects}
		>
			{ReleaseDialog}
		</CreatePage>
	);
}
