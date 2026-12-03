import { defineRoute as createFileRoute } from "lib/navigation";
import CreatePage from "components/common/CreatePage";
import MemberDialog from "components/team/MemberDialog";

export const Route = createFileRoute("/_authed/team_/new")({
	head: () => ({ meta: [{ title: "Новый участник - GoDevFlow" }] }),
	component: NewMember,
});
function NewMember() {
	return (
		<CreatePage
			title="Новый участник"
			back="/team"
			permission="manage_team"
		>
			{MemberDialog}
		</CreatePage>
	);
}