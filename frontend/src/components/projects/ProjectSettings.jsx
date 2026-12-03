import { useState } from "react";
import { Field, SelectInput, TextInput } from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { createRecord, deleteRecord, updateRecord } from "lib/records";
import { useCollection } from "hooks/useCollection";
import { METHODOLOGY, options } from "lib/labels";
import { workspacesApi } from "api/workspaces";
import { useAuth } from "lib/AuthContext";
import { PROFESSIONAL_ROLES } from "components/team/RoleSelection";

const PROJECT_ROLES = {
	member: "Участник",
	lead: "Руководитель",
	reviewer: "Ревьюер",
};

export default function ProjectSettings({ project, projectMembers, onSaved }) {
	const { user } = useAuth();
	const [name, setName] = useState(project.name || "");
	const [methodology, setMethodology] = useState(
		project.methodology || "scrum",
	);
	const [email, setEmail] = useState("");
	const [inviteLink, setInviteLink] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const members = useCollection("TeamMember", { sort: "name" });
	const [memberId, setMemberId] = useState("");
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
								onChange={(event) =>
									setName(event.target.value)
								}
							/>
						</Field>
						<Field label="Методология">
							<SelectInput
								value={methodology}
								onChange={(event) =>
									setMethodology(event.target.value)
								}
								options={options(METHODOLOGY)}
							/>
						</Field>
					</div>
					<ActionButton
						variant="outline"
						disabled={busy || !name.trim()}
						onClick={() =>
							run(async () => {
								await updateRecord("Project", project.id, {
									name,
									methodology,
								});
								await onSaved();
							})
						}
					>
						Сохранить настройки
					</ActionButton>
				</>
			)}
			<h4 className="text-sm font-semibold">Участники проекта</h4>
			{canInvite && (
				<div className="space-y-3">
					<h5 className="text-sm font-medium">Приглашения</h5>
					<form onSubmit={addMember} className="flex flex-wrap gap-2">
						<TextInput
							aria-label="Email приглашённого участника"
							type="email"
							required
							value={email}
							onChange={(event) => setEmail(event.target.value)}
							placeholder="Почта участника"
						/>
						<ActionButton type="submit" disabled={busy}>
							Пригласить в пространство и проект
						</ActionButton>
					</form>
					{inviteLink && (
						<TextInput
							aria-label="Ссылка приглашения"
							readOnly
							value={inviteLink}
							onFocus={(event) => event.target.select()}
						/>
					)}
				</div>
			)}
			<p className="text-xs text-muted-foreground">
				Смена методологии сохраняет существующие задачи и спринты.
				Проектная роль описывает обязанности; доступ к проекту
				определяется членством.
			</p>
			<div
				className="max-w-full overflow-x-auto"
				role="region"
				aria-label="Таблица участников проекта"
				tabIndex={0}
			>
				<table className="w-full min-w-[760px] text-left text-sm">
					<caption className="sr-only">Участники проекта</caption>
					<thead>
						<tr className="border-b">
							{[
								"№",
								"ФИО",
								"Почта",
								"Роль в проекте",
								"Специализации",
								"Действия",
							].map((label) => (
								<th
									key={label}
									scope="col"
									className="px-3 py-3 font-medium text-muted-foreground"
								>
									{label}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{projectMembers.map((member, index) => {
							const person = members.items.find(
								(item) => item.id === member.member_id,
							);
							const roles = person?.professional_roles?.length
								? person.professional_roles
								: [person?.role];
							return (
								<tr
									key={member.id}
									className="border-b align-top"
								>
									<td className="px-3 py-3">{index + 1}</td>
									<td className="px-3 py-3 break-words">
										{person?.name || member.member_id}
									</td>
									<td className="px-3 py-3 break-all">
										{person?.email || "-"}
									</td>
									<td className="px-3 py-3">
										{manager ? (
											<select
												aria-label={`Роль в проекте: ${person?.name || member.member_id}`}
												value={
													member.project_role ||
													"member"
												}
												disabled={busy}
												onChange={(event) =>
													run(async () => {
														await updateRecord(
															"ProjectMember",
															member.id,
															{
																project_role:
																	event.target
																		.value,
															},
														);
														await onSaved();
													})
												}
											>
												{[
													"member",
													"lead",
													"reviewer",
												].map((role) => (
													<option
														key={role}
														value={role}
													>
														{PROJECT_ROLES[role]}
													</option>
												))}
											</select>
										) : (
											PROJECT_ROLES[
												member.project_role
											] || member.project_role
										)}
									</td>
									<td className="px-3 py-3">
										{roles
											.filter(Boolean)
											.map(
												(role) =>
													PROFESSIONAL_ROLES[role] ||
													role,
											)
											.join(", ") || "-"}
									</td>
									<td className="px-3 py-3">
										{manager && (
											<ActionButton
												variant="outline"
												disabled={busy}
												onClick={() =>
													run(async () => {
														await deleteRecord(
															"ProjectMember",
															member.id,
														);
														await onSaved();
													})
												}
											>
												Убрать из проекта
											</ActionButton>
										)}
									</td>
								</tr>
							);
						})}
						{!projectMembers.length && (
							<tr>
								<td
									colSpan={6}
									className="px-3 py-6 text-muted-foreground"
								>
									Участники пока не добавлены.
								</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>
			{manager && (
				<form
					className="flex flex-wrap gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						run(async () => {
							await createRecord("ProjectMember", {
								project_id: project.id,
								member_id: memberId,
								project_role: "member",
							});
							setMemberId("");
							await onSaved();
						});
					}}
				>
					<SelectInput
						aria-label="Участник пространства"
						value={memberId}
						onChange={(event) => setMemberId(event.target.value)}
						options={[
							{ value: "", label: "Выберите участника" },
							...members.items
								.filter(
									(item) =>
										!projectMembers.some(
											(member) =>
												member.member_id === item.id,
										),
								)
								.map((item) => ({
									value: item.id,
									label: item.name,
								})),
						]}
					/>
					<ActionButton type="submit" disabled={busy || !memberId}>
						Добавить в проект
					</ActionButton>
				</form>
			)}
		</section>
	);
}