import { useEffect, useState } from "react";
import { defineRoute as createFileRoute } from "lib/navigation";
import { Building2, UserRound, Plus, Check } from "components/ui/icons";
import { toast } from "lib/toast";
import { useAuth } from "lib/AuthContext";
import { workspacesApi } from "api/workspaces";
import Button from "components/common/ActionButton";
import { Input } from "components/common/FormFields";
import WorkspaceMembers from "components/workspaces/WorkspaceMembers";

export const Route = createFileRoute("/_authed/workspaces")({
	head: () => ({ meta: [{ title: "Рабочие пространства - GoDevFlow" }] }),
	component: WorkspacesPage,
});

function WorkspacesPage() {
	const { user, refresh } = useAuth();
	const workspace = user?.workspace;
	const [name, setName] = useState("");
	const [type, setType] = useState("company");
	const [rename, setRename] = useState(workspace?.name || "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	useEffect(() => setRename(workspace?.name || ""), [workspace?.name]);
	const manager = ["owner", "admin"].includes(workspace?.role);
	const create = async (event) => {
		event.preventDefault();
		setBusy(true);
		setError("");
		try {
			const item = await workspacesApi.create(type, name.trim());
			await workspacesApi.select(item.id);
		} catch (reason) {
			setError(reason.message);
			setBusy(false);
		}
	};
	const save = async (event) => {
		event.preventDefault();
		setBusy(true);
		setError("");
		try {
			await workspacesApi.rename(workspace.id, rename.trim());
			await refresh();
			toast.success("Название сохранено");
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};
	return (
		<div className="workspaces-page max-w-4xl space-y-8">
			<header>
				<h1 className="text-2xl font-semibold">Рабочие пространства</h1>
				<p className="mt-2 text-sm text-muted-foreground">
					Личные проекты и компании в одном аккаунте. Данные и права
					разделены по пространствам.
				</p>
			</header>
			{error && (
				<p role="alert" className="py-3 text-sm text-destructive">
					{error}
				</p>
			)}
			<section className="space-y-2" aria-label="Ваши пространства">
				{user?.workspaces?.map((item) => {
					const Icon =
						item.type === "personal" ? UserRound : Building2;
					return (
						<div
							key={item.id}
							className="workspace-row flex flex-wrap items-center gap-4 px-4 py-5"
							data-active={item.id === workspace?.id}
						>
							<Icon
								aria-hidden="true"
								className="h-5 w-5 shrink-0 text-muted-foreground"
							/>
							<div className="min-w-0 flex-1">
								<h2 className="font-medium [overflow-wrap:anywhere]">
									{item.name}
								</h2>
								<p className="text-xs text-muted-foreground">
									{item.type === "personal"
										? "Личное пространство"
										: "Компания"}{" "}
									·{" "}
									{
										{
											owner: "Владелец",
											admin: "Администратор",
											member: "Участник",
										}[item.role]
									}
								</p>
							</div>
							{item.id === workspace?.id ? (
								<span className="inline-flex min-h-11 items-center gap-2 text-sm text-[var(--ds-link)]">
									<Check
										aria-hidden="true"
										className="h-4 w-4"
									/>
									Текущее
								</span>
							) : (
								<Button
									variant="ghost"
									disabled={busy}
									aria-label={`Открыть пространство «${item.name}»`}
									onClick={async () => {
										setBusy(true);
										try {
											await workspacesApi.select(item.id);
										} catch (reason) {
											setError(reason.message);
											setBusy(false);
										}
									}}
								>
									Открыть
								</Button>
							)}
						</div>
					);
				})}
				{!user?.workspaces?.length && (
					<p className="p-4 text-sm">
						Создайте пространство или примите приглашение от
						компании.
					</p>
				)}
			</section>
			<details
				className="workspace-create"
				open={!user?.workspaces?.length || undefined}
			>
				<summary className="cursor-pointer py-3 text-sm font-medium">
					<Plus aria-hidden="true" className="mr-2 inline h-4 w-4" />
					Создать пространство
				</summary>
				<form onSubmit={create} className="space-y-4 py-4">
					<div className="flex flex-wrap items-end gap-4">
						<label className="grid gap-2 text-sm">
							Тип пространства
							<select
								aria-label="Тип нового пространства"
								className="h-10 rounded border border-border bg-background px-3 text-sm"
								value={type}
								onChange={(event) =>
									setType(event.target.value)
								}
							>
								<option value="company">Компания</option>
								{!user?.workspaces?.some(
									(item) => item.type === "personal",
								) && <option value="personal">Для себя</option>}
							</select>
						</label>
						<label className="grid min-w-0 flex-1 basis-60 gap-2 text-sm">
							Название пространства
							<Input
								aria-label="Название нового пространства"
								className="min-w-0 flex-1 basis-60"
								required
								maxLength={120}
								value={name}
								onChange={(event) =>
									setName(event.target.value)
								}
								placeholder="Название пространства"
							/>
						</label>
						<Button type="submit" disabled={busy || !name.trim()}>
							Создать
						</Button>
					</div>
				</form>
			</details>
			{workspace && manager && (
				<form onSubmit={save} className="panel space-y-3 p-4">
					<h2 className="font-semibold">
						Настройки выбранного пространства
					</h2>
					<label htmlFor="workspace-name" className="block text-sm">
						Название
					</label>
					<div className="flex gap-3">
						<Input
							id="workspace-name"
							required
							maxLength={120}
							value={rename}
							onChange={(event) => setRename(event.target.value)}
						/>
						<Button type="submit" disabled={busy || !rename.trim()}>
							Сохранить
						</Button>
					</div>
				</form>
			)}
			{workspace && (
				<WorkspaceMembers
					key={workspace.id}
					workspace={workspace}
					user={user}
				/>
			)}
		</div>
	);
}