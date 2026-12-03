import { useEffect, useState } from "react";
import { Copy, PlugZap, Save } from "components/ui/icons";
import { toast } from "lib/toast";
import ActionButton from "components/common/ActionButton";
import { Spinner } from "components/common/States";
import { Field, TextInput, TextArea } from "components/common/FormFields";
import {
	INTEGRATIONS,
	runIntegrationAction,
	updateIntegrationConfig,
	webhookUrl,
} from "lib/integration-config";
import { formatDate } from "lib/format";
import { getWorkspaceId } from "lib/workspace-store";

const STATUS = {
	connected: ["chip-ok", "Подключено"],
	error: ["chip-risk", "Ошибка"],
	pending: ["chip-warn", "Не проверено"],
	disconnected: ["chip-idle", "Не подключено"],
};

export default function ConnectorPanel({
	integrationKey,
	config,
	canManage,
	onSaved,
	onEvent,
}) {
	const meta = INTEGRATIONS[integrationKey];
	const [form, setForm] = useState({
		base_url: "",
		enabled: false,
		username: "",
		token: "",
		webhook_secret: "",
	});
	const [busy, setBusy] = useState("");
	const [result, setResult] = useState(null);
	const [policy, setPolicy] = useState({ resources: [], workflows: [] });
	useEffect(() => {
		setPolicy({
			resources: config?.access_policy?.resources || [],
			workflows: config?.access_policy?.workflows || [],
		});
	}, [config]);
	const dirty =
		form.base_url !== (config?.base_url || "") ||
		form.enabled !== Boolean(config?.enabled) ||
		Boolean(form.username || form.token || form.webhook_secret) ||
		JSON.stringify(policy.resources) !==
			JSON.stringify(config?.access_policy?.resources || []) ||
		JSON.stringify(policy.workflows) !==
			JSON.stringify(config?.access_policy?.workflows || []);

	useEffect(
		() =>
			setForm({
				base_url: config?.base_url || "",
				enabled: Boolean(config?.enabled),
				username: "",
				token: "",
				webhook_secret: "",
			}),
		[config?.base_url, config?.enabled, integrationKey],
	);
	const set = (key) => (e) =>
		setForm({
			...form,
			[key]:
				e.target.type === "checkbox"
					? e.target.checked
					: e.target.value,
		});
	const [chip, label] = STATUS[config?.status] || STATUS.disconnected;

	const save = async (event) => {
		event.preventDefault();
		if (busy) return;
		if (
			(form.enabled || form.base_url) &&
			!/^https:\/\//.test(form.base_url)
		)
			return toast.error("Адрес должен начинаться с https://");
		setBusy("save");
		try {
			await updateIntegrationConfig(integrationKey, {
				...form,
				access_policy: policy,
			});
			toast.success(`${meta.name}: настройки сохранены`);
			setForm((current) => ({
				...current,
				username: "",
				token: "",
				webhook_secret: "",
			}));
			await onSaved?.();
		} catch (error) {
			toast.error(
				error?.status === 403
					? "Нет прав на изменение интеграций"
					: `Не сохранено: ${error?.message}`,
			);
		} finally {
			setBusy("");
		}
	};

	const run = async (action, body = {}) => {
		if (busy) return;
		setBusy(action);
		setResult(null);
		try {
			const res = await runIntegrationAction(
				integrationKey,
				action,
				body,
			);
			const text = res.ok
				? `${res.status || "200"} · ${res.message || "Операция выполнена"}`
				: `${res.status || "Ошибка"} · ${res.message || "Провайдер не выполнил операцию"}`;
			setResult({ ok: res.ok, text, data: res.data });
			res.ok
				? toast.success(`${meta.name}: операция выполнена`)
				: toast.error(`${meta.name}: ${text}`);
		} catch (error) {
			setResult({
				ok: false,
				text: `${error?.status || "Ошибка сети"} · ${error?.data?.message || error?.message || "Провайдер недоступен"}`,
			});
		} finally {
			setBusy("");
			onSaved?.();
			onEvent?.();
		}
	};

	return (
		<div className="min-w-0 space-y-10">
			<section className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="min-w-0">
						<h2 className="text-[16px] font-semibold">
							Подключение {meta.name}
						</h2>
						<p className="text-[13px] text-[var(--ds-text-subtle)]">
							{meta.description}
						</p>
					</div>
					<span className={chip}>{label}</span>
				</div>
				{config?.last_error && (
					<p role="alert" className="gdf-error-text mt-2 text-[13px]">
						{config.last_error}
					</p>
				)}
				{config?.last_checked_at && (
					<p className="mt-1 text-[12px] text-[var(--ds-text-subtlest)]">
						Проверено{" "}
						{formatDate(config.last_checked_at, "d MMM, HH:mm")}
					</p>
				)}

				<form
					onSubmit={save}
					className="mt-4 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2"
				>
					<Field
						label="Адрес"
						hint={meta.urlHint}
						className="sm:col-span-2"
					>
						<TextInput
							value={form.base_url}
							onChange={set("base_url")}
							disabled={!canManage}
							placeholder="https://"
						/>
					</Field>
					<Field
						label={meta.userLabel}
						hint="Пусто - оставить текущее значение."
					>
						<TextInput
							value={form.username}
							onChange={set("username")}
							disabled={!canManage}
							autoComplete="off"
						/>
					</Field>
					<Field
						label={meta.tokenLabel}
						hint="Хранится на сервере, не показывается."
					>
						<TextInput
							type="password"
							value={form.token}
							onChange={set("token")}
							disabled={!canManage}
							autoComplete="new-password"
						/>
					</Field>
					<details className="sm:col-span-2">
						<summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
							Авторизация входящих событий
						</summary>
						<Field
							label="Секрет вебхука"
							hint="HMAC-SHA256: workspace.provider.timestamp.eventId.тело. Пустое поле сохраняет текущий секрет."
						>
							<TextInput
								type="password"
								value={form.webhook_secret}
								onChange={set("webhook_secret")}
								disabled={!canManage}
								autoComplete="new-password"
							/>
						</Field>
					</details>
					<label className="flex min-h-11 items-center gap-2 text-[14px] sm:col-span-2">
						<input
							type="checkbox"
							checked={form.enabled}
							onChange={set("enabled")}
							disabled={!canManage}
							className="h-4 w-4"
						/>{" "}
						Интеграция включена
					</label>
					{canManage && (
						<div className="space-y-4 sm:col-span-2">
							<Field
								label={
									integrationKey === "n8n"
										? "Разрешённые пути webhook"
										: "Разрешённые ресурсы"
								}
								hint="Один job, topic или webhook на строку. Пустой список запрещает ресурсные действия."
							>
								<TextArea
									value={policy.resources.join("\n")}
									onChange={(event) =>
										setPolicy((current) => ({
											...current,
											resources:
												event.target.value.split("\n"),
										}))
									}
									onBlur={() =>
										setPolicy((current) => ({
											...current,
											resources: current.resources
												.map((value) => value.trim())
												.filter(Boolean),
										}))
									}
								/>
							</Field>
							{integrationKey === "n8n" && (
								<Field
									label="ID процессов n8n для просмотра"
									hint="Один ID на строку. ID указан в адресе процесса в n8n; он отличается от пути webhook."
								>
									<TextArea
										value={policy.workflows.join("\n")}
										onChange={(event) =>
											setPolicy((current) => ({
												...current,
												workflows:
													event.target.value.split(
														"\n",
													),
											}))
										}
										onBlur={() =>
											setPolicy((current) => ({
												...current,
												workflows: current.workflows
													.map((value) =>
														value.trim(),
													)
													.filter(Boolean),
											}))
										}
									/>
								</Field>
							)}
						</div>
					)}
					{(canManage || config?.permissions?.test) && (
						<div className="flex flex-wrap gap-2 sm:col-span-2">
							{canManage && (
								<ActionButton
									type="submit"
									disabled={Boolean(busy)}
								>
									{busy === "save" ? <Spinner /> : <Save />}{" "}
									Сохранить
								</ActionButton>
							)}
							<ActionButton
								variant="outline"
								disabled={
									Boolean(busy) || dirty || !config?.enabled
								}
								onClick={() => run("test")}
							>
								{busy === "test" ? <Spinner /> : <PlugZap />}{" "}
								Проверить подключение
							</ActionButton>
						</div>
					)}
				</form>
				{dirty && (
					<p
						role="status"
						className="mt-3 text-sm text-muted-foreground"
					>
						Сохраните изменения перед проверкой подключения.
					</p>
				)}
				{result && (
					<div
						role="status"
						className={`mt-4 rounded-[6px] p-3 text-[13px] ${result.ok ? "bg-[var(--ds-bg-success)]" : "bg-[var(--ds-bg-danger)]"}`}
					>
						<p className="font-semibold">
							{result.ok ? "Успешно" : "Не выполнено"}:{" "}
							{result.text}
						</p>
						{result.data && (
							<pre className="scroll-thin mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-[12px]">
								{JSON.stringify(result.data, null, 2)}
							</pre>
						)}
					</div>
				)}
			</section>

			<details className="panel">
				<summary className="min-h-11 cursor-pointer py-3 text-[16px] font-semibold">
					Входящий webhook
				</summary>
				<p className="mt-2 break-all text-xs text-muted-foreground">
					X-Workspace-ID: {getWorkspaceId()}. Также нужны
					X-GoDevFlow-Timestamp (Unix seconds), X-GoDevFlow-Event-ID
					(уникальный ID) и X-GoDevFlow-Signature (sha256=подпись).
				</p>
				<p className="mt-1 text-[13px] text-[var(--ds-text-subtle)]">
					Укажите этот адрес в {meta.name}, чтобы события появлялись в
					ленте. Тело: {"{"}
					"type", "status", "message", "topic", "project"{"}"}.
				</p>
				<div className="mt-2 flex items-center gap-2">
					<code className="num min-w-0 flex-1 truncate rounded-[4px] bg-[var(--ds-bg-neutral)] px-2 py-1.5 text-[13px]">
						{webhookUrl(integrationKey)}
					</code>
					<button
						type="button"
						onClick={async () => {
							try {
								await navigator.clipboard.writeText(
									webhookUrl(integrationKey),
								);
								toast.success("Скопировано");
							} catch {
								toast.error(
									"Не удалось скопировать адрес. Выделите и скопируйте его вручную.",
								);
							}
						}}
						aria-label="Скопировать адрес вебхука"
						className="gdf-icon-btn"
					>
						<Copy className="h-4 w-4" />
					</button>
				</div>
			</details>
		</div>
	);
}