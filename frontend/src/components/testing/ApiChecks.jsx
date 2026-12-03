import { useState } from "react";
import { Play } from "components/ui/icons";
import { API_BASE, API_PREFIX, sessionHeaders } from "api/client";
import Section from "components/common/Section";
import { Spinner } from "components/common/States";
import { cn } from "lib/utils";

const BACKEND_API_PREFIX = "/api";

const GROUPS = [
	{
		key: "frontend",
		label: "Аккаунт и данные",
		prefix: API_PREFIX,
		checks: [
			{
				id: "me",
				method: "GET",
				path: "/auth/me",
				expect: 200,
				title: "Текущая сессия",
			},
			{
				id: "anon",
				method: "GET",
				path: "/auth/me",
				expect: 401,
				anonymous: true,
				title: "Без токена → 401",
			},
			{
				id: "projects",
				method: "GET",
				path: "/projects?limit=1",
				expect: 200,
				title: "Список проектов",
			},
			{
				id: "tasks",
				method: "GET",
				path: "/tasks?limit=1",
				expect: 200,
				title: "Список задач",
			},
			{
				id: "cases",
				method: "GET",
				path: "/test-cases?limit=1",
				expect: 200,
				title: "Тест-кейсы",
			},
			{
				id: "defects",
				method: "GET",
				path: "/defects/count",
				expect: 200,
				title: "Счётчик дефектов",
			},
		],
	},
	{
		key: "backend",
		label: "Интеграции и операции",
		prefix: BACKEND_API_PREFIX,
		checks: [
			{
				id: "integrations",
				method: "GET",
				path: "/config/integrations",
				expect: 200,
				title: "Конфигурация интеграций",
			},
			{
				id: "records-validate",
				method: "POST",
				path: "/records/",
				body: {},
				expect: 400,
				title: "Валидация records → 400",
			},
			{
				id: "integrations-unknown",
				method: "PUT",
				path: "/config/integrations/unknown",
				body: {},
				expect: 404,
				title: "Неизвестная интеграция → 404",
			},
		],
	},
];

async function runCheck(prefix, check) {
	const started = performance.now();
	try {
		const res = await fetch(`${API_BASE}${prefix}${check.path}`, {
			method: check.method,
			headers: {
				Accept: "application/json",
				...(check.body ? { "Content-Type": "application/json" } : {}),
				...(!check.anonymous ? sessionHeaders() : {}),
			},
			body: check.body ? JSON.stringify(check.body) : undefined,
		});
		const text = await res.text();
		return {
			status: res.status,
			ms: Math.round(performance.now() - started),
			ok: res.status === check.expect,
			body: text.slice(0, 1200),
		};
	} catch (error) {
		return {
			status: 0,
			ms: Math.round(performance.now() - started),
			ok: false,
			body: error?.message || "Сетевая ошибка",
		};
	}
}

function ResultBadge({ result, expect, running }) {
	if (running)
		return (
			<span className="chip-idle">
				<Spinner /> Выполняется
			</span>
		);
	if (!result) return <span className="chip-idle">Не запускалось</span>;
	if (result.ok) return <span className="chip-ok">✓ {result.status}</span>;
	return (
		<span className="chip-risk">
			✕ {result.status || "сеть"} ≠ {expect}
		</span>
	);
}

export default function ApiChecks({ index = 0 }) {
	const [results, setResults] = useState({});
	const [running, setRunning] = useState(() => new Set());
	const all = GROUPS.flatMap((group) =>
		group.checks.map((check) => ({
			group,
			check,
			key: `${group.key}:${check.id}`,
		})),
	);
	const done = all.filter((item) => results[item.key]);
	const passed = done.filter((item) => results[item.key].ok).length;
	const busy = running.size > 0;

	const execute = async (items) => {
		setRunning(
			(current) =>
				new Set([...current, ...items.map((item) => item.key)]),
		);
		await Promise.all(
			items.map(async (item) => {
				const result = await runCheck(item.group.prefix, item.check);
				setResults((current) => ({ ...current, [item.key]: result }));
				setRunning((current) => {
					const next = new Set(current);
					next.delete(item.key);
					return next;
				});
			}),
		);
	};

	return (
		<Section
			index={index}
			eyebrow="Контракт"
			title="API-проверки"
			hint="Живые запросы к Frontend и Backend API: ожидаемый статус, время ответа и тело."
			action={
				<>
					<span
						aria-live="polite"
						className="num text-[13px] text-muted-foreground"
					>
						{done.length
							? `${passed}/${done.length} пройдено`
							: `${all.length} проверок`}
					</span>
					<button
						type="button"
						onClick={() => execute(all)}
						disabled={busy}
						aria-busy={busy}
						className="inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold disabled:opacity-45"
					>
						{busy ? <Spinner /> : <Play className="h-3.5 w-3.5" />}{" "}
						{busy ? "Проверяем…" : "Запустить все"}
					</button>
				</>
			}
		>
			<div className="grid gap-6 lg:grid-cols-2">
				{GROUPS.map((group) => {
					const items = all.filter(
						(item) => item.group.key === group.key,
					);
					return (
						<div key={group.key} className="gdf-outline min-w-0">
							<div className="gdf-outline-b flex items-center justify-between gap-3 px-4 py-3">
								<div className="min-w-0">
									<h3 className="text-[15px] font-medium">
										{group.label}
									</h3>
									<p className="num truncate text-[12px] text-muted-foreground">
										{group.prefix}
									</p>
								</div>
								<button
									type="button"
									onClick={() => execute(items)}
									disabled={busy}
									className="inline-flex min-h-9 shrink-0 items-center gap-1 text-[13px] font-semibold disabled:opacity-45"
								>
									<Play className="h-3 w-3" /> Группу
								</button>
							</div>
							<ul className="divide-y">
								{items.map(({ check, key }) => {
									const result = results[key];
									return (
										<li key={key} className="px-4 py-3">
											<div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
												<span
													className={cn(
														"num w-12 shrink-0 text-[12px] font-semibold",
														check.method === "GET"
															? "status-info-text"
															: "status-warning-text",
													)}
												>
													{check.method}
												</span>
												<span className="min-w-0 flex-1">
													<span className="block text-[14px]">
														{check.title}
													</span>
													<span className="num block truncate text-[12px] text-muted-foreground">
														{check.path} · ждём{" "}
														{check.expect}
													</span>
												</span>
												{result && (
													<span className="num text-[12px] text-muted-foreground">
														{result.ms} мс
													</span>
												)}
												<ResultBadge
													result={result}
													expect={check.expect}
													running={running.has(key)}
												/>
												<button
													type="button"
													onClick={() =>
														execute([
															{
																group,
																check,
																key,
															},
														])
													}
													disabled={running.has(key)}
													aria-label={`Запустить: ${check.title}`}
													className="gdf-icon-btn h-9 w-9 disabled:opacity-45"
												>
													<Play className="h-3.5 w-3.5" />
												</button>
											</div>
											{result?.body && (
												<details className="mt-2">
													<summary className="cursor-pointer text-[12px] text-muted-foreground hover:text-foreground">
														Ответ
													</summary>
													<pre className="scroll-thin num mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-[10px] bg-foreground/[0.04] p-3 text-[12px] leading-relaxed">
														{result.body}
													</pre>
												</details>
											)}
										</li>
									);
								})}
							</ul>
						</div>
					);
				})}
			</div>
		</Section>
	);
}