import { useState } from "react";
import FeaturePlaceholder from "components/common/FeaturePlaceholder";
import ActionButton from "components/common/ActionButton";

export const PROFESSIONAL_ROLES = {
	team_lead: "Team Lead", frontend: "Frontend", backend: "Backend", fullstack: "Full-stack", devops: "DevOps", dba: "DBA", qa: "QA",
};

export default function RoleSelection({ roles = [] }) {
	const [selected, setSelected] = useState(() => roles.filter(role => PROFESSIONAL_ROLES[role]));
	return <FeaturePlaceholder title="Роли пользователя" description="Можно выбрать несколько специализаций. Это предварительный выбор: backend пока не поддерживает сохранение нескольких ролей, права доступа не изменяются.">
		<fieldset className="space-y-3">
			<legend className="sr-only">Предварительный выбор ролей</legend>
			<div className="flex flex-wrap gap-2">
				{Object.entries(PROFESSIONAL_ROLES).map(([role, label]) => <label key={role} className="flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm">
					<input type="checkbox" className="accent-black" checked={selected.includes(role)} onChange={event => setSelected(current => event.target.checked ? [...current, role] : current.filter(value => value !== role))} />{label}
				</label>)}
			</div>
			<p role="status" className="text-xs text-muted-foreground">Предварительно выбрано: {selected.map(role => PROFESSIONAL_ROLES[role]).join(", ") || "нет ролей"}. Не сохранено.</p>
			<ActionButton disabled>Сохранение ролей в разработке</ActionButton>
		</fieldset>
	</FeaturePlaceholder>;
}
