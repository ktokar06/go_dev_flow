import { useEffect, useState } from "react";
import { workspacesApi } from "api/workspaces";
import { DataBoundary } from "components/common/States";
import RoleSelection, {
	PROFESSIONAL_ROLES,
} from "components/team/RoleSelection";
import ActionButton from "components/common/ActionButton";
import { useAuth } from "lib/AuthContext";

const labels = {
	owner: "Владелец",
	admin: "Администратор",
	member: "Участник",
};

export default function WorkspaceMembers({ workspace }) {
	const { user } = useAuth();
	const manager = ["owner", "admin"].includes(workspace.role);
	const [invites, setInvites] = useState([]);
	const [email, setEmail] = useState("");
	const [link, setLink] = useState("");
	const [busy, setBusy] = useState(false);
	const [actionError, setActionError] = useState("");
	const run = async (operation) => {
		setBusy(true);
		setActionError("");
		try {
			await operation();
			setRevision((value) => value + 1);
		} catch (reason) {
			setActionError(reason.message);
		} finally {
			setBusy(false);
		}
	};
	const [members, setMembers] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [revision, setRevision] = useState(0);
	const [selected, setSelected] = useState("");
	useEffect(() => {
		let active = true;
		setLoading(true);
		setMembers([]);
		setSelected("");
		workspacesApi
			.members(workspace.id)
			.then((result) => {
				if (active) {
					setMembers(result.items || []);
					setError(null);
				}
			})
			.catch((reason) => {
				if (active) setError(reason);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		if (manager)
			workspacesApi
				.invites(workspace.id)
				.then((result) => {
					if (active) setInvites(result.items || []);
				})
				.catch((reason) => {
					if (active) setActionError(reason.message);
				});
		return () => {
			active = false;
		};
	}, [workspace.id, revision, manager]);
	const member = members.find((item) => item.user_id === selected);
	return (
		<div className="space-y-5">
			{actionError && (
				<p role="alert" className="text-destructive">
					{actionError}
				</p>
			)}
			{manager && workspace.type === "company" && (
				<section className="panel space-y-3">
					<h2 className="font-semibold">Приглашения</h2>
					<form
						className="flex flex-wrap gap-2"
						onSubmit={(event) => {
							event.preventDefault();
							run(async () => {
								const result = await workspacesApi.invite(
									workspace.id,
									{ email, role: "member" },
								);
								setLink(
									`${window.location.origin}/invite/${result.token}`,
								);
								setEmail("");
							});
						}}
					>
						<input
							aria-label="Email приглашённого"
							placeholder="Почта участника"
							type="email"
							required
							value={email}
							onChange={(event) => setEmail(event.target.value)}
						/>
						<ActionButton type="submit" disabled={busy}>
							Создать приглашение
						</ActionButton>
					</form>
					{link && (
						<label className="block text-sm">
							Передайте ссылку участнику. Письмо автоматически не
							отправляется.
							<input
								className="mt-2 w-full"
								readOnly
								value={link}
								onFocus={(event) => event.target.select()}
							/>
						</label>
					)}
					<details>
						<summary className="cursor-pointer text-sm">
							История приглашений ({invites.length})
						</summary>
						<ul>
							{invites.map((invite) => (
								<li
									key={invite.id}
									className="flex flex-wrap justify-between gap-2 py-2 text-sm"
								>
									<span>
										{invite.email} ·{" "}
										{{
											pending: "Ожидает принятия",
											accepted: "Принято",
											revoked: "Отозвано",
											expired: "Истекло",
										}[invite.status] || invite.status}
									</span>
									{invite.status === "pending" && (
										<ActionButton
											variant="outline"
											disabled={busy}
											onClick={() =>
												run(() =>
													workspacesApi.revoke(
														workspace.id,
														invite.id,
													),
												)
											}
										>
											Отозвать
										</ActionButton>
									)}
								</li>
							))}
						</ul>
					</details>
				</section>
			)}
			<section className="panel space-y-4">
				<h2 className="font-semibold">Участники пространства</h2>
				<DataBoundary
					loading={loading}
					error={error}
					onRetry={() => setRevision((value) => value + 1)}
				>
					<div
						className="max-w-full overflow-x-auto"
						role="region"
						aria-label="Таблица участников"
						tabIndex={0}
					>
						<table className="w-full min-w-[760px] text-left text-sm">
							<caption className="sr-only">
								Участники рабочего пространства
							</caption>
							<thead>
								<tr className="border-b">
									{[
										"№",
										"ФИО",
										"Почта",
										"Роль",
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
								{members.map((item, index) => {
									const canManage =
										manager &&
										item.role !== "owner" &&
										item.user_id !== user.id &&
										(workspace.role === "owner" ||
											item.role === "member");
									const specializations = (
										item.professional_roles?.length
											? item.professional_roles
											: [item.professional_role]
									)
										.filter(Boolean)
										.map(
											(role) =>
												PROFESSIONAL_ROLES[role] ||
												role,
										)
										.join(", ");
									return (
										<tr
											key={item.user_id}
											className="border-b last:border-0"
										>
											<td className="px-3 py-4 align-top tabular-nums">
												{index + 1}
											</td>
											<th
												scope="row"
												className="max-w-64 break-words px-3 py-4 align-top font-medium"
											>
												{item.full_name || "Не указано"}
											</th>
											<td className="min-w-60 max-w-80 px-3 py-4 align-top [overflow-wrap:anywhere]">
												{item.email}
											</td>
											<td className="px-3 py-4 align-top">
												{canManage &&
												workspace.role === "owner" ? (
													<select
														aria-label={`Роль ${item.full_name || item.email}`}
														value={item.role}
														disabled={busy}
														onChange={(event) =>
															run(() =>
																workspacesApi.changeRole(
																	workspace.id,
																	item.user_id,
																	event.target
																		.value,
																),
															)
														}
													>
														{Object.entries(labels)
															.filter(
																([value]) =>
																	value !==
																	"owner",
															)
															.map(
																([
																	value,
																	label,
																]) => (
																	<option
																		key={
																			value
																		}
																		value={
																			value
																		}
																	>
																		{label}
																	</option>
																),
															)}
													</select>
												) : (
													labels[item.role] ||
													item.role
												)}
											</td>
											<td className="max-w-64 px-3 py-4 align-top">
												{item.role === "owner"
													? "-"
													: specializations ||
														"Не назначены"}
											</td>
											<td className="px-3 py-4 align-top">
												<div className="flex flex-wrap gap-2">
													{item.role !== "owner" && (
														<ActionButton
															variant="ghost"
															aria-expanded={
																selected ===
																item.user_id
															}
															onClick={() =>
																setSelected(
																	selected ===
																		item.user_id
																		? ""
																		: item.user_id,
																)
															}
														>
															Специализации
														</ActionButton>
													)}
													{canManage && (
														<ActionButton
															variant="ghost"
															disabled={busy}
															onClick={() =>
																run(() =>
																	workspacesApi.removeMember(
																		workspace.id,
																		item.user_id,
																	),
																)
															}
														>
															Удалить
														</ActionButton>
													)}
													{item.role === "owner" &&
														"-"}
												</div>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
					{!members.length && (
						<p className="text-sm text-muted-foreground">
							Участников нет.
						</p>
					)}
				</DataBoundary>
			</section>
			{member && (
				<section className="space-y-2">
					<h2 className="text-sm font-semibold [overflow-wrap:anywhere]">
						{member.full_name || member.email}
					</h2>
					<RoleSelection
						key={`${workspace.id}:${member.user_id}`}
						roles={
							member.professional_roles || [
								member.professional_role,
							]
						}
						onSave={
							manager
								? async (roles) => {
										await workspacesApi.specializations(
											workspace.id,
											member.user_id,
											roles,
										);
										setRevision((value) => value + 1);
									}
								: undefined
						}
					/>
				</section>
			)}
		</div>
	);
}