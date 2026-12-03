import { useEffect, useState } from "react";
import ActionButton from "components/common/ActionButton";
import { runIntegrationAction } from "lib/integration-config";

export default function JenkinsBuildDetails({
	job,
	number,
	onBack,
	canConfigure,
}) {
	const [data, setData] = useState(null);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(true);
	const [revision, setRevision] = useState(0);
	const [consoleText, setConsoleText] = useState(null);
	const [consoleError, setConsoleError] = useState("");
	const [consoleLoading, setConsoleLoading] = useState(false);
	const [pipeline, setPipeline] = useState(null);
	const [pipelineError, setPipelineError] = useState("");
	const [pipelineLoading, setPipelineLoading] = useState(false);

	const loadPipeline = async () => {
		setPipelineLoading(true);
		setPipelineError("");
		try {
			const result = await runIntegrationAction(
				"jenkins",
				"pipeline-config",
				{ job },
			);
			if (!result.ok)
				throw new Error(
					result.message || "Не удалось загрузить pipeline.",
				);
			setPipeline(result.data);
		} catch (reason) {
			setPipelineError(reason.message);
		} finally {
			setPipelineLoading(false);
		}
	};

	useEffect(() => {
		let active = true;
		setLoading(true);
		setError("");
		runIntegrationAction("jenkins", "build-details", { job, number })
			.then((result) => {
				if (!result.ok)
					throw new Error(
						result.status === 404
							? "Сборка не найдена в Jenkins."
							: result.message || "Не удалось загрузить сборку.",
					);
				if (active) setData(result.data);
			})
			.catch((reason) => {
				if (active) setError(reason.message);
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [job, number, revision]);
	useEffect(() => {
		if (!consoleLoading) return;
		let active = true;
		setConsoleError("");
		runIntegrationAction("jenkins", "build-console", { job, number })
			.then((result) => {
				if (!result.ok)
					throw new Error(
						result.message || "Не удалось загрузить журнал.",
					);
				if (active) setConsoleText(result.data.text);
			})
			.catch((reason) => {
				if (active) setConsoleError(reason.message);
			})
			.finally(() => {
				if (active) setConsoleLoading(false);
			});
		return () => {
			active = false;
		};
	}, [job, number, consoleLoading]);
	return (
		<section className="min-w-0 space-y-5" aria-label={`Сборка №${number}`}>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="text-xl font-semibold">Сборка №{number}</h2>
				<ActionButton variant="ghost" onClick={onBack}>
					К сборкам задания
				</ActionButton>
			</div>
			<p className="break-all text-sm text-muted-foreground">{job}</p>
			<ActionButton
				variant="ghost"
				disabled={loading}
				onClick={() => setRevision((value) => value + 1)}
			>
				Обновить сборку
			</ActionButton>
			{loading && (
				<p role="status" className="text-sm">
					Загружаем сборку…
				</p>
			)}
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
			{data && (
				<dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
					{[
						["Название", data.displayName || `#${number}`],
						[
							"Результат",
							data.building
								? "Выполняется"
								: data.result || "Не определён",
						],
						[
							"Начало",
							data.timestamp
								? new Date(data.timestamp).toLocaleString(
										"ru-RU",
									)
								: "-",
						],
						[
							"Длительность",
							`${Math.round((data.duration || 0) / 1000)} с`,
						],
						[
							"Ожидаемая длительность",
							data.estimatedDuration > 0
								? `${Math.round(data.estimatedDuration / 1000)} с`
								: "-",
						],
					].map(([label, value]) => (
						<div key={label}>
							<dt className="text-muted-foreground">{label}</dt>
							<dd className="mt-1 break-words">{value}</dd>
						</div>
					))}
				</dl>
			)}
			{!data?.building &&
				["FAILURE", "UNSTABLE", "ABORTED"].includes(data?.result) && (
					<section
						className="min-w-0 space-y-3"
						aria-label="Настройка pipeline"
					>
						<h3 className="font-semibold">Настройка pipeline</h3>
						<p className="text-sm text-muted-foreground">
							Текущее определение задания в Jenkins. Оно может
							отличаться от кода, с которым выполнялась эта
							сборка.
						</p>
						{canConfigure ? (
							<>
								<ActionButton
									variant="ghost"
									disabled={pipelineLoading}
									onClick={loadPipeline}
								>
									{pipelineLoading
										? "Загружаем код…"
										: "Показать код pipeline"}
								</ActionButton>
								{pipelineError && (
									<p role="alert">{pipelineError}</p>
								)}
								{pipeline?.script && (
									<pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words text-xs">
										{pipeline.script}
									</pre>
								)}
								{pipeline && !pipeline.script && (
									<p className="text-sm">
										{pipeline.kind === "pipeline"
											? `Код хранится в репозитории: ${pipeline.script_path || "Jenkinsfile"}. Исправьте его в SCM.`
											: "У этого задания нет inline-кода pipeline."}
									</p>
								)}
							</>
						) : (
							<p className="text-sm">
								Код настройки доступен владельцу и
								администратору подключения.
							</p>
						)}
					</section>
				)}
			{data && (
				<section className="min-w-0 space-y-3 border-t pt-4">
					<h3 className="font-semibold">Журнал сборки</h3>
					<ActionButton
						variant="ghost"
						disabled={consoleLoading}
						onClick={() => setConsoleLoading(true)}
					>
						{consoleLoading
							? "Загружаем журнал…"
							: consoleText === null
								? "Загрузить журнал"
								: "Обновить журнал"}
					</ActionButton>
					{consoleError && (
						<p role="alert" className="text-sm text-destructive">
							{consoleError}
						</p>
					)}
					{consoleText !== null && (
						<pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words text-xs [overflow-wrap:anywhere]">
							{consoleText || "Журнал пока пуст."}
						</pre>
					)}
				</section>
			)}
		</section>
	);
}
