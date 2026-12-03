import { useEffect, useState } from "react";
import { apiFetch } from "api/client";
import { releaseAction } from "api/releases";
import { updateRecord } from "lib/records";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";
import Button from "components/common/ActionButton";
import { Input } from "components/common/FormFields";
import { useFeatureAvailability } from "hooks/useFeatureAvailability";

export default function ReleaseOperations({ release, onChanged }) {
	const { user } = useAuth();
	const delivery = useFeatureAvailability("release_delivery");
	const [jobs, setJobs] = useState({
		ci_job: release.ci_job || "",
		deploy_job: release.deploy_job || "",
		rollback_job: release.rollback_job || "",
	});
	const [deployments, setDeployments] = useState([]);
	const [version, setVersion] = useState("");
	const [builds, setBuilds] = useState({});
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const [revision, setRevision] = useState(0);
	const canDeploy = hasPermission(user, "deploy_production");
	useEffect(() => {
		let active = true;
		apiFetch(`/api/releases/${release.id}/deployments`)
			.then((result) => {
				if (active) setDeployments(result.items || []);
			})
			.catch((reason) => {
				if (active) setError(reason.message);
			});
		return () => {
			active = false;
		};
	}, [release.id, revision]);
	const run = async (operation) => {
		setBusy(true);
		setError("");
		try {
			await operation();
			await onChanged();
			setRevision((value) => value + 1);
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};
	return (
		<section className="panel space-y-4 p-4">
			<h2 className="font-semibold">Доставка релиза</h2>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
			{hasPermission(user, "manage_releases") && (
				<form
					className="space-y-3"
					onSubmit={(event) => {
						event.preventDefault();
						run(() => updateRecord("Release", release.id, jobs));
					}}
				>
					<div className="grid gap-3 sm:grid-cols-3">
						{[
							["ci_job", "CI job"],
							["deploy_job", "Deploy job"],
							["rollback_job", "Rollback job"],
						].map(([key, label]) => (
							<label key={key} className="text-sm">
								{label}
								<Input
									value={jobs[key]}
									onChange={(event) =>
										setJobs({
											...jobs,
											[key]: event.target.value,
										})
									}
								/>
							</label>
						))}
					</div>
					<Button type="submit" variant="outline" disabled={busy}>
						Сохранить jobs
					</Button>
				</form>
			)}
			{canDeploy && (
				<div className="flex flex-wrap gap-2">
					<Button
						variant="outline"
						disabled={busy}
						onClick={() =>
							run(() =>
								releaseAction(release.id, "approve", {
									status: "approved",
									note: "Согласовано через UI",
								}),
							)
						}
					>
						Согласовать релиз
					</Button>
					<form
						className="flex flex-wrap gap-2"
						onSubmit={(event) => {
							event.preventDefault();
							run(() =>
								releaseAction(release.id, "rollback", {
									version,
								}),
							);
						}}
					>
						<Input
							aria-label="Версия для отката"
							required
							placeholder="Ранее развёрнутая версия"
							value={version}
							onChange={(event) => setVersion(event.target.value)}
						/>
						<Button
							type="submit"
							variant="outline"
							disabled={busy || !delivery.available}
						>
							Откатить
						</Button>
					</form>
				</div>
			)}
			<div className="flex items-center justify-between">
				<h3 className="text-sm font-medium">История развёртываний</h3>
				<Button
					variant="outline"
					disabled={busy}
					onClick={() => setRevision((value) => value + 1)}
				>
					Обновить список
				</Button>
			</div>
			{!deployments.length && (
				<p className="text-sm text-muted-foreground">
					Развёртываний пока нет.
				</p>
			)}
			{deployments.map((item) => (
				<div
					key={item.id}
					className="space-y-2 border-t border-border pt-3"
				>
					<p className="break-all text-sm">
						{item.target_version} · {item.status} · {item.id}
					</p>
					{canDeploy && delivery.available && (
						<div className="flex flex-wrap gap-2">
							<Input
								className="max-w-xs"
								type="number"
								min="1"
								aria-label={`Номер сборки ${item.id}`}
								placeholder="Номер сборки, если известен"
								value={builds[item.id] || ""}
								onChange={(event) =>
									setBuilds({
										...builds,
										[item.id]: event.target.value,
									})
								}
							/>
							<Button
								variant="outline"
								disabled={busy}
								onClick={() =>
									run(() =>
										releaseAction(
											release.id,
											"deployment-status",
											{
												deployment_id: item.id,
												...(builds[item.id]
													? {
															build_number:
																Number(
																	builds[
																		item.id
																	],
																),
														}
													: {}),
											},
										),
									)
								}
							>
								Сверить с Jenkins
							</Button>
						</div>
					)}
				</div>
			))}
		</section>
	);
}