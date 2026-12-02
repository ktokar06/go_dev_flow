import { useState } from "react";
import { Field, SelectInput, TextInput } from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { updateRecord } from "lib/records";
import { METHODOLOGY, options } from "lib/labels";
import { workspacesApi } from "api/workspaces";
import { useAuth } from "lib/AuthContext";

export default function ProjectSettings({ project, projectMembers, onSaved }) {
	const { user } = useAuth();
	const [name, setName] = useState(project.name || "");
	const [methodology, setMethodology] = useState(project.methodology || "scrum");
	const [email, setEmail] = useState("");
	const [inviteLink, setInviteLink] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const manager = ["owner", "admin"].includes(user.workspace_role);
	const canInvite = manager && user.workspace?.type === "company";
	const run = async (operation) => {
		setBusy(true);
		setError("");
		try {
			await operation();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};
	const addMember = (event) => {
		event.preventDefault();
		run(async () => {
			const result = await workspacesApi.invite(user.workspace.id, {
				email: email.trim(),
				role: "member",
				project_id: project.id,
				project_role: "member",
			});
			setInviteLink(`${window.location.origin}/invite/${result.token}`);
			setEmail("");
		});
	};
	return (
		<section className="panel space-y-4 p-4">
			<h3 className="font-semibold">Настройки проекта</h3>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
			{manager && (
				<>
					<div className="grid gap-3 sm:grid-cols-2">
						<Field label="Название">
							<TextInput
								value={name}
								onChange={(event) => setName(event.target.value)}
							/>
						</Field>
						<Field label="Методология">
							<SelectInput
								value={methodology}
								onChange={(event) => setMethodology(event.target.value)}
								options={options(METHODOLOGY)}
							/>
						</Field>
					</div>
					<ActionButton
						variant="outline"
						disabled={busy || !name.trim()}
						onClick={() =>
							run(async () => {
								await updateRecord("Project", project.id, { name, methodology });
								await onSaved();
							})
						}
					>
						Сохранить настройки
					</ActionButton>
				</>
			)}
			<h4 className="text-sm font-semibold">Участники проекта</h4>
			{projectMembers.map((member) => (
				<div key={member.id} className="flex justify-between gap-3 text-sm">
					<span>{member.member_name || member.member_email || member.member_id}</span>
					<span>{member.project_role}</span>
				</div>
			))}
			{canInvite && (
				<form onSubmit={addMember} className="flex flex-wrap gap-2">
					<TextInput
						aria-label="Email приглашённого участника"
						type="email"
						required
						value={email}
						onChange={(event) => setEmail(event.target.value)}
						placeholder="Email участника"
					/>
					<ActionButton type="submit" disabled={busy}>
						Пригласить в пространство и проект
					</ActionButton>
				</form>
			)}
			{inviteLink && (
				<TextInput
					aria-label="Ссылка приглашения"
					readOnly
					value={inviteLink}
					onFocus={(event) => event.target.select()}
				/>
			)}
		</section>
	);
}
