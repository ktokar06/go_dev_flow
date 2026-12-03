import { useState } from "react";
import ActionButton from "components/common/ActionButton";

export const PROFESSIONAL_ROLES = {
	team_lead: "Team Lead",
	frontend: "Frontend",
	backend: "Backend",
	fullstack: "Full-stack",
	devops: "DevOps",
	dba: "DBA",
	qa: "QA",
};

export default function RoleSelection({ roles = [], onSave }) {
	const [selected, setSelected] = useState(() =>
		roles.filter((role) => PROFESSIONAL_ROLES[role]),
	);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");

	const save = async () => {
		if (busy || !onSave) return;
		setBusy(true);
		setMessage("");

		try {
			await onSave(selected);
			setMessage("Специализации сохранены");
		} catch (reason) {
			setMessage(reason.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="panel">
			<h3 className="font-semibold">Профессиональные специализации</h3>
			<p className="mb-3 text-sm text-muted-foreground">
				Назначаются руководителем и определяют рабочий доступ к
				интеграциям. Административная роль пространства задаётся
				отдельно.
			</p>
			<fieldset className="space-y-3" disabled={busy || !onSave}>
				<legend className="sr-only">Специализации</legend>
				<div className="flex flex-wrap gap-2">
					{Object.entries(PROFESSIONAL_ROLES).map(([role, label]) => (
						<label
							key={role}
							className="flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm"
						>
							<input
								type="checkbox"
								className="accent-black"
								checked={selected.includes(role)}
								onChange={(event) =>
									setSelected((current) =>
										event.target.checked
											? [...current, role]
											: current.filter(
													(value) => value !== role,
												),
									)
								}
							/>
							{label}
						</label>
					))}
				</div>
				<p role="status" className="text-xs text-muted-foreground">
					{message}
				</p>
				<ActionButton disabled={busy || !onSave} onClick={save}>
					{busy ? "Сохраняем…" : "Сохранить специализации"}
				</ActionButton>
			</fieldset>
		</section>
	);
}