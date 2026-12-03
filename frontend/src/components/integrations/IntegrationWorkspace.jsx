import { useState } from "react";
import ActionButton from "components/common/ActionButton";
import { Field, TextInput, TextArea } from "components/common/FormFields";
import ConnectorPanel from "components/integrations/ConnectorPanel";
import EventFeed from "components/integrations/EventFeed";
import JenkinsBuildDetails from "components/integrations/JenkinsBuildDetails";
import { DataBoundary } from "components/common/States";
import { useCollection } from "hooks/useCollection";
import { INTEGRATIONS, runIntegrationAction } from "lib/integration-config";

const VIEWS = {
	jenkins: {
		list: "Задания",
		item: "Задание",
		history: "События",
		empty: "Добавьте разрешённые задания в настройках подключения.",
		action: "Запустить сборку",
		field: "job",
		operation: "build",
	},
	n8n: {
		list: "Процессы",
		item: "Процесс",
		history: "События выполнения",
		empty: "Добавьте ID процессов для просмотра и пути webhook для запуска в настройках.",
		action: "Запустить webhook",
		field: "webhook",
		operation: "trigger",
	},
	kafka: {
		list: "Топики",
		item: "Топик",
		history: "События",
		empty: "Добавьте разрешённые топики в настройках подключения Kafka REST Proxy.",
		action: "Отправить сообщение",
		field: "topic",
		operation: "publish",
	},
};

export default function IntegrationWorkspace({
	source,
	config,
	onSaved,
	projectId,
	projectName,
}) {
	const meta = INTEGRATIONS[source];
	const view = VIEWS[source];
	const [section, setSection] = useState("overview");
	const [query, setQuery] = useState("");
	const [selected, setSelected] = useState("");
	const [detail, setDetail] = useState(null);
	const [buildNumber, setBuildNumber] = useState(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [message, setMessage] = useState("");
	const [payload, setPayload] = useState("{}");
	const [branch, setBranch] = useState("");
	const [brokers, setBrokers] = useState(null);
	const resources =
		source === "n8n" && section !== "webhooks"
			? config?.access_policy?.workflows || []
			: config?.access_policy?.resources || [];
	const events = useCollection("IntegrationEvent", {
		filter: {
			source,
			...(projectName ? { project_name: projectName } : {}),
		},
		filterKey: `${source}:${projectId || ""}`,
		enabled: Boolean(config?.permissions?.read),
	});
	const canRead = Boolean(config?.permissions?.read);
	const canExecute = Boolean(config?.permissions?.execute);
	const connected = Boolean(config?.enabled && config?.base_url);
	const filtered = resources.filter((name) =>
		name.toLowerCase().includes(query.toLowerCase()),
	);

	const inspect = async (resource) => {
		if (busy) return;
		setSelected(resource);
		setBuildNumber(null);
		setDetail(null);
		setError("");
		setMessage("");
		if (source === "n8n" && section === "webhooks") return;
		setBusy(true);

		try {
			const result = await runIntegrationAction(source, "inspect", {
				[view.field]: resource,
			});
			if (!result.ok) throw new Error(result.message);
			setDetail(result.data);
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	const execute = async (event) => {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setError("");
		setMessage("");

		try {
			const body = {
				[view.field]: selected,
				...(projectId ? { project_id: projectId } : {}),
			};
			if (source === "jenkins" && branch.trim())
				body.params = { BRANCH: branch.trim() };
			if (source !== "jenkins") {
				const value = JSON.parse(payload);
				if (
					source === "n8n" &&
					(!value ||
						Array.isArray(value) ||
						typeof value !== "object")
				)
					throw new Error("Для webhook нужен JSON-объект");
				body[source === "kafka" ? "value" : "payload"] = value;
			}
			const result = await runIntegrationAction(
				source,
				view.operation,
				body,
			);
			if (!result.ok) throw new Error(result.message);
			setMessage(result.message || "Провайдер принял запрос.");
			await events.reload();
		} catch (reason) {
			setError(
				reason instanceof SyntaxError
					? "Проверьте синтаксис JSON"
					: reason.message,
			);
		} finally {
			setBusy(false);
		}
	};

	const change = (next) => {
		setSection(next);
		setBuildNumber(null);
		setQuery("");
		setSelected("");
		setDetail(null);
		setError("");
		setMessage("");
	};

	const loadBrokers = async () => {
		if (busy) return;
		setBusy(true);
		setError("");
		try {
			const result = await runIntegrationAction("kafka", "brokers");
			if (!result.ok) throw new Error(result.message);
			setBrokers(result.data.brokers);
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="integration-workspace min-w-0">
			<header className="flex flex-wrap items-center justify-between gap-3 border-b pb-5">
				<h1 className="text-xl font-semibold">{meta.name}</h1>
				<span className="text-xs text-muted-foreground">
					{config?.status === "connected"
						? "Подключено"
						: connected
							? "Подключение не подтверждено"
							: "Не подключено"}
				</span>
			</header>
			<div className="grid gap-6 pt-5 md:grid-cols-[180px_minmax(0,1fr)]">
				<aside className="space-y-5">
					<nav
						aria-label={`Разделы ${meta.name}`}
						className="space-y-1"
					>
						{[
							["overview", "Обзор"],
							["resources", view.list],
							...(source === "n8n"
								? [["webhooks", "Webhooks"]]
								: []),
							...(source === "kafka" &&
							config?.permissions?.configure
								? [["brokers", "Брокеры"]]
								: []),
							["events", view.history],
							...(config?.permissions?.configure
								? [["settings", "Подключение"]]
								: []),
						].map(([key, label]) => (
							<button
								key={key}
								type="button"
								disabled={busy}
								aria-current={
									section === key ? "page" : undefined
								}
								onClick={() => change(key)}
								className={`block w-full px-3 py-2 text-left text-sm ${section === key ? "font-semibold" : "text-muted-foreground"}`}
							>
								{label}
							</button>
						))}
					</nav>
				</aside>
				<div className="min-w-0 space-y-5">
					{source === "jenkins" && buildNumber !== null && canRead ? (
						<JenkinsBuildDetails
							key={`${selected}:${buildNumber}`}
							job={selected}
							canConfigure={Boolean(
								config?.permissions?.configure,
							)}
							number={buildNumber}
							onBack={() => setBuildNumber(null)}
						/>
					) : (
						<>
							{section === "settings" ? (
								<ConnectorPanel
									integrationKey={source}
									config={config}
									canManage={Boolean(
										config?.permissions?.configure,
									)}
									onSaved={onSaved}
								/>
							) : !canRead ? (
								<p role="status">
									Чтение этой интеграции недоступно вашей
									роли.
								</p>
							) : section === "brokers" ? (
								<section className="space-y-4">
									<h2 className="text-lg font-semibold">
										Брокеры Kafka
									</h2>
									<p className="text-sm text-muted-foreground">
										Идентификаторы брокеров подключённого
										REST Proxy. Сведения о кластере доступны
										администраторам пространства.
									</p>
									<ActionButton
										variant="outline"
										disabled={busy || !connected}
										onClick={loadBrokers}
									>
										{busy
											? "Загружаем…"
											: "Получить брокеры"}
									</ActionButton>
									{!connected && (
										<p className="text-sm">
											Сначала настройте подключение Kafka.
										</p>
									)}
									{error && (
										<p
											role="alert"
											className="text-sm text-destructive"
										>
											{error}
										</p>
									)}
									{brokers && (
										<ul className="divide-y rounded-md border">
											{brokers.map((id) => (
												<li
													key={id}
													className="p-3 text-sm"
												>
													Брокер {id}
												</li>
											))}
											{!brokers.length && (
												<li className="p-3 text-sm">
													REST Proxy не вернул
													брокеры.
												</li>
											)}
										</ul>
									)}
								</section>
							) : section === "events" ? (
								<>
									<h2 className="text-lg font-semibold">
										{view.history}
									</h2>
									<DataBoundary
										loading={events.loading}
										error={events.error}
										onRetry={events.retry}
									>
										<EventFeed
											events={events.items}
											empty="Событий пока нет. Здесь появятся результаты запросов и входящие события провайдера."
										/>
									</DataBoundary>
								</>
							) : (
								<>
									<div className="flex flex-wrap items-center justify-between gap-3">
										<div>
											<h2 className="text-xl font-semibold">
												{selected ||
													(section === "overview"
														? `${meta.name} · рабочий обзор`
														: view.list)}
											</h2>
											<p className="mt-1 text-sm text-muted-foreground">
												{source === "jenkins"
													? "Задания CI и результаты последних сборок."
													: source === "n8n"
														? "Процессы автоматизации, узлы и запуск webhook."
														: "Топики Kafka, разделы и публикация сообщений."}
											</p>
										</div>
										{selected && (
											<ActionButton
												variant="outline"
												disabled={busy}
												onClick={() => {
													setSelected("");
													setDetail(null);
													setError("");
													setMessage("");
												}}
											>
												К списку
											</ActionButton>
										)}
									</div>
									{!connected && (
										<div className="flex flex-wrap items-center gap-3 border-b pb-4">
											<p className="text-sm">
												Подключите {meta.name}, чтобы
												получать данные сервиса.
											</p>
											<ActionButton
												variant="ghost"
												onClick={() =>
													change("settings")
												}
											>
												Настроить подключение
											</ActionButton>
										</div>
									)}
									{!selected && (
										<>
											<TextInput
												aria-label={`Поиск: ${view.list}`}
												placeholder={`Поиск: ${view.list.toLowerCase()}…`}
												value={query}
												onChange={(event) =>
													setQuery(event.target.value)
												}
											/>
											<div className="overflow-auto">
												<table className="w-full text-left text-sm">
													<thead>
														<tr className="border-b">
															<th className="py-3 pr-3">
																{section ===
																"webhooks"
																	? "Webhook"
																	: view.item}
															</th>
															<th className="p-3">
																Источник
															</th>
															<th className="py-3 pl-3">
																Просмотр
															</th>
														</tr>
													</thead>
													<tbody>
														{filtered.map(
															(name) => (
																<tr
																	key={name}
																	className="border-b last:border-0"
																>
																	<td className="break-all py-3 pr-3 font-medium">
																		{name}
																	</td>
																	<td className="p-3 text-muted-foreground">
																		{source ===
																		"kafka"
																			? "REST Proxy"
																			: meta.name}
																	</td>
																	<td className="py-3 pl-3">
																		<ActionButton
																			variant="ghost"
																			disabled={
																				busy ||
																				!connected
																			}
																			onClick={() =>
																				inspect(
																					name,
																				)
																			}
																		>
																			Открыть
																		</ActionButton>
																	</td>
																</tr>
															),
														)}
													</tbody>
												</table>
											</div>
											{!filtered.length && (
												<p className="py-6 text-sm text-muted-foreground">
													{query
														? "Ничего не найдено."
														: view.empty}
												</p>
											)}
										</>
									)}
									{busy && (
										<p role="status" className="text-sm">
											Получаем ответ провайдера…
										</p>
									)}
									{error && (
										<div role="alert" className="space-y-2">
											<p className="text-sm text-destructive">
												{error}
											</p>
											{selected && (
												<ActionButton
													variant="outline"
													disabled={busy}
													onClick={() =>
														inspect(selected)
													}
												>
													Повторить чтение
												</ActionButton>
											)}
										</div>
									)}
									{message && (
										<p role="status" className="text-sm">
											{message}
										</p>
									)}
									{detail && (
										<>
											<ActionButton
												variant="ghost"
												disabled={busy}
												onClick={() =>
													inspect(selected)
												}
											>
												Обновить данные
											</ActionButton>
											<ResourceDetails
												source={source}
												data={detail}
												onBuild={setBuildNumber}
												busy={busy}
											/>
										</>
									)}
									{selected &&
										canExecute &&
										connected &&
										(source !== "n8n" ||
											section === "webhooks") && (
											<form
												onSubmit={execute}
												className="space-y-3 border-t pt-4"
											>
												<h3 className="font-medium">
													{view.action}
												</h3>
												{source === "jenkins" ? (
													<Field label="Ветка (необязательно)">
														<TextInput
															value={branch}
															onChange={(event) =>
																setBranch(
																	event.target
																		.value,
																)
															}
															placeholder="main"
															maxLength={200}
														/>
													</Field>
												) : (
													<Field label="Данные JSON">
														<TextArea
															rows={5}
															value={payload}
															onChange={(event) =>
																setPayload(
																	event.target
																		.value,
																)
															}
															className="font-mono"
														/>
													</Field>
												)}
												{source === "n8n" && (
													<p className="text-xs text-muted-foreground">
														Запуск использует
														разрешённый путь
														/webhook/{selected}.
													</p>
												)}
												<ActionButton
													type="submit"
													disabled={busy}
												>
													{view.action}
												</ActionButton>
											</form>
										)}
								</>
							)}
						</>
					)}
				</div>
			</div>
		</section>
	);
}

function ResourceDetails({ source, data, onBuild, busy }) {
	if (source === "n8n")
		return (
			<section className="space-y-4">
				<div className="flex flex-wrap items-center gap-3">
					<h3 className="font-semibold">{data.name}</h3>
					<span className="text-xs text-muted-foreground">
						{data.active ? "Активен" : "Выключен"}
					</span>
				</div>
				<ul className="divide-y">
					{data.nodes.map((node) => (
						<li key={node.id} className="py-3">
							<p className="break-words text-sm font-medium">
								{node.name}
							</p>
							<p className="mt-1 break-all text-xs text-muted-foreground">
								{node.type}
							</p>
						</li>
					))}
				</ul>
				{!data.nodes.length && (
					<p className="text-sm">Узлов пока нет.</p>
				)}
				<p className="text-xs text-muted-foreground">
					Узлы процесса. Настройка связей и параметров выполняется в
					редакторе n8n.
				</p>
			</section>
		);
	const columns =
		source === "jenkins"
			? [
					["number", "Сборка"],
					["result", "Результат"],
					["building", "Выполняется"],
					["duration", "Длительность, мс"],
				]
			: [
					["partition", "Раздел"],
					["leader", "Брокер-лидер"],
				];
	const rows = source === "jenkins" ? data.builds : data.partitions;

	return (
		<section className="space-y-3">
			<h3 className="font-semibold">
				{source === "jenkins" ? "Последние сборки" : "Разделы топика"}
			</h3>
			{source === "jenkins" && (
				<p className="text-sm text-muted-foreground">
					{data.inQueue
						? "Задание находится в очереди"
						: "Задание не находится в очереди"}
				</p>
			)}
			<div className="overflow-auto">
				<table className="w-full text-left text-sm">
					<thead>
						<tr className="border-b">
							{columns.map(([key, label]) => (
								<th key={key} className="p-3">
									{label}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{rows.map((row, index) => (
							<tr
								key={row.number ?? index}
								className="border-b last:border-0"
							>
								{columns.map(([key]) => (
									<td key={key} className="p-3">
										{source === "jenkins" &&
										key === "number" ? (
											<button
												type="button"
												disabled={busy}
												aria-label={`Открыть сборку №${row.number}`}
												className="min-h-10 py-2 font-medium underline underline-offset-4"
												onClick={() =>
													onBuild(row.number)
												}
											>
												#{row.number}
											</button>
										) : typeof row[key] === "boolean" ? (
											row[key] ? (
												"Да"
											) : (
												"Нет"
											)
										) : (
											String(row[key] ?? "-")
										)}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
				{!rows.length && (
					<p className="py-4 text-sm">Данных пока нет.</p>
				)}
			</div>
		</section>
	);
}
