import { useEffect, useRef, useState } from "react";
import ActionButton from "components/common/ActionButton";

const examples = [
	["Проекты", "SELECT id, name, key\nFROM projects\nLIMIT 100;"],
	["Задачи", "SELECT issue_key, title, status\nFROM tasks\nLIMIT 100;"],
	[
		"Задачи в работе",
		"SELECT issue_key, title, status\nFROM tasks\nWHERE status = 'in_progress'\nORDER BY title\nLIMIT 100;",
	],
];

function display(value) {
	if (value === null) return "NULL";
	if (typeof value === "object") return JSON.stringify(value);
	return String(value ?? "");
}

export default function QueryPanel({ executeQuery }) {
	const [sql, setSql] = useState(examples[0][1]);
	const [result, setResult] = useState(null);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const editor = useRef(null);
	const request = useRef(null);
	useEffect(() => () => request.current?.abort(), []);

	const run = async () => {
		if (!executeQuery || request.current || !sql.trim()) return;
		const selection = sql.slice(
			editor.current.selectionStart,
			editor.current.selectionEnd,
		);
		const query = selection.trim() || sql.trim();
		const controller = new AbortController();
		request.current = controller;
		setBusy(true);
		setError("");
		setResult(null);
		setMessage("Выполняется запрос…");
		try {
			const data = await executeQuery({
				sql: query,
				signal: controller.signal,
			});
			if (controller.signal.aborted) return;
			if (
				!Array.isArray(data?.columns) ||
				!Array.isArray(data?.rows) ||
				!data.columns.every(
					(column) => typeof column.name === "string",
				) ||
				!data.rows.every(
					(row) =>
						Array.isArray(row) &&
						row.length === data.columns.length,
				)
			)
				throw new Error(
					"Сервер вернул неподдерживаемый формат результата.",
				);
			setResult(data);
			setMessage(
				`Получено строк: ${data.rows.length}${data.truncated ? ". Достигнут лимит результата." : "."}`,
			);
		} catch (failure) {
			if (!controller.signal.aborted) {
				setError(failure.message || "Не удалось выполнить запрос.");
				setMessage("");
			}
		} finally {
			if (request.current === controller) {
				request.current = null;
				setBusy(false);
			}
		}
	};

	return (
		<section className="query-panel" aria-labelledby="query-title">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 id="query-title">SQL-запрос</h2>
					<p className="mt-1 text-sm text-muted-foreground">
						SELECT по одной бизнес-таблице: поля, WHERE, ORDER BY,
						LIMIT до 200 строк. Только доступные вам записи; время
						выполнения до 2 секунд.
					</p>
				</div>
				<span className="text-xs text-muted-foreground">
					PostgreSQL
				</span>
			</div>
			{!executeQuery && (
				<p id="query-connection" className="query-notice" role="status">
					Выполнение SQL пока не подключено к серверу. Редактор
					доступен; данные появятся после подключения API.
				</p>
			)}
			<div
				className="flex flex-wrap items-center gap-2"
				aria-label="Примеры SQL"
			>
				<span className="text-sm text-muted-foreground">Примеры:</span>
				{examples.map(([label, query]) => (
					<ActionButton
						key={label}
						variant="ghost"
						size="sm"
						disabled={busy}
						onClick={() => {
							setSql(query);
							editor.current.focus();
						}}
					>
						{label}
					</ActionButton>
				))}
			</div>
			<label className="sr-only" htmlFor="sql-editor">
				SQL-код
			</label>
			<textarea
				id="sql-editor"
				ref={editor}
				className="query-editor"
				value={sql}
				spellCheck={false}
				autoCapitalize="off"
				autoCorrect="off"
				readOnly={busy}
				aria-describedby="query-help"
				onChange={(event) => setSql(event.target.value)}
				onKeyDown={(event) => {
					if (
						(event.ctrlKey || event.metaKey) &&
						event.key === "Enter"
					) {
						event.preventDefault();
						void run();
					}
				}}
			/>
			<div className="flex flex-wrap items-center gap-3">
				<ActionButton
					disabled={!executeQuery || busy || !sql.trim()}
					aria-describedby={
						!executeQuery ? "query-connection" : undefined
					}
					onClick={run}
				>
					{busy ? "Выполняется…" : "Выполнить"}
				</ActionButton>
				{busy && (
					<ActionButton
						variant="outline"
						onClick={() => {
							request.current?.abort();
							request.current = null;
							setBusy(false);
							setMessage("Ожидание ответа отменено.");
						}}
					>
						Отменить ожидание
					</ActionButton>
				)}
				<ActionButton
					variant="ghost"
					disabled={busy || !sql}
					onClick={() => {
						setSql("");
						setResult(null);
						setError("");
						setMessage("");
						editor.current.focus();
					}}
				>
					Очистить
				</ActionButton>
				<p id="query-help" className="text-xs text-muted-foreground">
					Ctrl / ⌘ + Enter · выполнить выделенный SQL или весь текст
				</p>
			</div>
			<section
				className="query-results"
				aria-labelledby="query-results-title"
				aria-busy={busy}
			>
				<h3 id="query-results-title">Результат</h3>
				{message && (
					<p className="mt-2 text-sm" role="status">
						{message}
					</p>
				)}
				{error && (
					<p
						className="mt-2 whitespace-pre-wrap break-words text-sm text-destructive"
						role="alert"
					>
						{error}
					</p>
				)}
				{result
					? result.columns.length > 0 && (
							<div
								className="query-table-scroll"
								tabIndex={0}
								role="region"
								aria-label="Таблица результата SQL"
							>
								<table>
									<thead>
										<tr>
											{result.columns.map(
												(column, index) => (
													<th key={index} scope="col">
														{column.name}
														{column.type && (
															<span>
																{column.type}
															</span>
														)}
													</th>
												),
											)}
										</tr>
									</thead>
									<tbody>
										{result.rows.map((row, index) => (
											<tr key={index}>
												{row.map((value, cell) => (
													<td
														key={cell}
														className={
															value === null
																? "text-muted-foreground"
																: undefined
														}
													>
														{display(value)}
													</td>
												))}
											</tr>
										))}
									</tbody>
								</table>
								{!result.rows.length && (
									<p className="p-4 text-sm text-muted-foreground">
										Запрос выполнен. Строк нет.
									</p>
								)}
							</div>
						)
					: !busy &&
						!error && (
							<p className="mt-3 text-sm text-muted-foreground">
								Запрос ещё не выполнен.
							</p>
						)}
			</section>
		</section>
	);
}