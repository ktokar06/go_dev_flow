import { useEffect, useState } from "react";
import { workspacesApi } from "api/workspaces";
import { DataBoundary } from "components/common/States";
import FeaturePlaceholder from "components/common/FeaturePlaceholder";
import RoleSelection, { PROFESSIONAL_ROLES } from "components/team/RoleSelection";
import ActionButton from "components/common/ActionButton";

const labels = { owner: "Владелец", admin: "Администратор", member: "Участник" };

export default function WorkspaceMembers({ workspace }) {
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
		workspacesApi.members(workspace.id).then(result => {
			if (active) { setMembers(result.items || []); setError(null); }
		}).catch(reason => { if (active) setError(reason); }).finally(() => { if (active) setLoading(false); });
		return () => { active = false; };
	}, [workspace.id, revision]);
	const member = members.find(item => item.user_id === selected);
	return <div className="space-y-5">
		<section className="panel space-y-4">
			<h2 className="font-semibold">Участники пространства</h2>
			<DataBoundary loading={loading} error={error} onRetry={() => setRevision(value => value + 1)}>
				<ul className="divide-y">
					{members.map(item => <li key={item.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
						<div className="min-w-0 [overflow-wrap:anywhere]"><p className="text-sm font-medium">{item.full_name || item.email}</p><p className="text-xs text-muted-foreground">{item.email}</p><p className="mt-1 text-xs">{labels[item.role] || item.role} · {PROFESSIONAL_ROLES[item.professional_role] || item.professional_role || "Без специализации"}</p></div>
						<ActionButton variant="outline" aria-expanded={selected === item.user_id} onClick={() => setSelected(selected === item.user_id ? "" : item.user_id)}>Роли</ActionButton>
					</li>)}
				</ul>
				{!members.length && <p className="text-sm text-muted-foreground">Участников нет.</p>}
			</DataBoundary>
		</section>
		{member && <section className="space-y-2"><h2 className="text-sm font-semibold [overflow-wrap:anywhere]">{member.full_name || member.email}</h2><RoleSelection key={`${workspace.id}:${member.user_id}`} roles={member.professional_roles || [member.professional_role]} /></section>}
		<FeaturePlaceholder title="Управление участниками и приглашениями" description="Изменение прав и состава команды временно недоступно: при проверке обнаружена ошибка идентификаторов участников в API." />
	</div>;
}
