import { useState } from "react";
import { defineRoute, useNavigate } from "lib/navigation";
import ProjectDialog from "components/projects/ProjectDialog";
import {
	Dialog,
	DialogContent,
	DialogTitle,
	DialogDescription,
} from "components/ui/dialog";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";
import { Route as list } from "./projects.index";

export const Route = defineRoute("/_authed/projects/new")({
	head: () => ({ meta: [{ title: "Новый проект - GoDevFlow" }] }),
	component: NewProject,
});

function NewProject() {
	const navigate = useNavigate();
	const [busy, setBusy] = useState(false);
	const { user } = useAuth();
	const List = list.component;
	const leave = () => !busy && navigate({ to: "/projects" });
	return (
		<>
			<List />
			<Dialog open onOpenChange={(open) => !open && leave()}>
				<DialogContent
					hideClose={busy}
					className="app-project-wizard"
					onEscapeKeyDown={(event) => busy && event.preventDefault()}
					onPointerDownOutside={(event) => event.preventDefault()}
				>
					<DialogTitle>Новый проект</DialogTitle>
					<DialogDescription>
						Настройте пространство для работы команды.
					</DialogDescription>
					{hasPermission(user, "manage_projects") ? (
						<ProjectDialog
							onBusyChange={setBusy}
							onOpenChange={(open) => !open && leave()}
							onCreated={(project) =>
								navigate({
									to: "/projects/$projectId",
									params: { projectId: project.id },
								})
							}
						/>
					) : (
						<p role="alert">Недостаточно прав.</p>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}