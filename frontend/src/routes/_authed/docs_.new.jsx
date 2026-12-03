import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { toast } from "lib/toast";
import PageHeader from "components/common/PageHeader";
import DocumentDialog from "components/docs/DocumentDialog";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";

export const Route = createFileRoute("/_authed/docs_/new")({
	head: () => ({ meta: [{ title: "Новый документ - GoDevFlow" }] }),
	component: NewDocPage,
});

function NewDocPage() {
	const navigate = useNavigate();
	const { user } = useAuth();
	const { items: projects } = useCollection("Project", { sort: "name" });
	return (
		<div className="mx-auto max-w-3xl space-y-5">
			<PageHeader title="Новый документ" />
			<DocumentDialog
				open
				onOpenChange={(open) => !open && navigate({ to: "/docs" })}
				projects={projects}
				defaultType={user?.role === "qa" ? "test_plan" : "spec"}
				onCreated={(created) => {
					toast.success("Документ создан");
					if (created?.id)
						navigate({
							to: "/docs/$docId",
							params: { docId: created.id },
						});
					else navigate({ to: "/docs" });
				}}
			/>
		</div>
	);
}