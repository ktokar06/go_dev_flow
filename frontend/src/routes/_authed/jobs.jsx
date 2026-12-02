import { useState } from "react";
import { defineRoute as createFileRoute } from "lib/navigation";
import { apiFetch } from "api/client";
import Button from "components/common/ActionButton";
import { Input } from "components/common/FormFields";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";

export const Route = createFileRoute("/_authed/jobs")({
	head: () => ({ meta: [{ title: "Фоновые задания — GoDevFlow" }] }),
	component: JobsPage,
});

function JobsPage() {
	const { user } = useAuth();
	const [job, setJob] = useState(null);
	const [id, setId] = useState("");
	const [provider, setProvider] = useState("jenkins");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const run = async (request) => {
		setBusy(true);
		setError("");
		try {
			const result = await request();
			setJob(result);
			setId(result.id);
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};
	const create = (kind) =>
		run(() =>
			apiFetch("/api/jobs", {
				method: "POST",
				headers: { "Idempotency-Key": crypto.randomUUID() },
				body: { kind, ...(kind === "report.tasks" ? {} : { integration: provider }) },
			}),
		);
	return (
		<div className="space-y-5">
			<header>
				<h1 className="text-2xl font-semibold">Фоновые задания</h1>
				<p className="mt-2 text-sm text-muted-foreground">
					Отчёты и импорт выполняются в очереди. Сохраните ID, чтобы вернуться к
					результату.
				</p>
			</header>
			{error && (
				<p role="alert" className="text-destructive">
					{error}
				</p>
			)}
			<section className="panel flex flex-wrap items-center gap-3 p-4" aria-busy={busy}>
				<h2 className="basis-full text-base font-semibold">Запустить задание</h2>
				<Button disabled={busy} onClick={() => create("report.tasks")}>
					Сформировать отчёт по задачам
				</Button>
				{hasPermission(user, "manage_integrations") && (
					<>
						<label
							htmlFor="job-provider"
							className="mt-4 basis-full text-sm font-medium"
						>
							Сервис для импорта и проверки
						</label>
						<select
							id="job-provider"
							aria-label="Провайдер импорта"
							className="h-10 rounded border border-border bg-background px-3"
							value={provider}
							onChange={(event) => setProvider(event.target.value)}
						>
							<option value="jenkins">Jenkins</option>
							<option value="n8n">n8n</option>
						</select>
						<Button
							variant="outline"
							disabled={busy}
							onClick={() => create("integration.sync")}
						>
							Импортировать историю
						</Button>
						<Button
							variant="outline"
							disabled={busy}
							onClick={() => create("integration.check")}
						>
							Проверить подключение
						</Button>
					</>
				)}
			</section>
			<form
				className="panel flex flex-wrap gap-3 p-4"
				onSubmit={(event) => {
					event.preventDefault();
					run(() => apiFetch(`/api/jobs/${encodeURIComponent(id.trim())}`));
				}}
			>
				<h2 className="basis-full text-base font-semibold">Найти результат</h2>
				<label htmlFor="job-id" className="basis-full text-sm font-medium">
					ID задания
				</label>
				<Input
					id="job-id"
					aria-label="ID задания"
					className="min-w-0 flex-1 basis-64"
					required
					value={id}
					onChange={(event) => setId(event.target.value)}
					placeholder="UUID задания"
				/>
				<Button type="submit" variant="outline" disabled={busy || !id.trim()}>
					{busy ? "Загружаем…" : "Обновить статус"}
				</Button>
			</form>
			{job && (
				<section className="panel space-y-3 p-4">
					<h2 className="font-semibold">
						{{
							"report.tasks": "Отчёт по задачам",
							"integration.sync": "Импорт истории",
							"integration.check": "Проверка подключения",
						}[job.kind] || job.kind}
					</h2>
					<p className="text-sm">
						Статус:{" "}
						{{
							queued: "В очереди",
							running: "Выполняется",
							succeeded: "Завершено",
							failed: "Ошибка",
							retrying: "Повторная попытка",
						}[job.status] || job.status}
					</p>
					{job.error_code && <p className="text-destructive">{job.error_code}</p>}
					<details>
						<summary className="min-h-11 cursor-pointer py-3 text-sm">
							Технические данные результата
						</summary>
						<pre className="max-h-96 overflow-auto rounded bg-muted p-3 text-xs">
							{JSON.stringify(job.result || job, null, 2)}
						</pre>
					</details>
				</section>
			)}
		</div>
	);
}
