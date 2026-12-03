import { useEffect, useState } from "react";
import { Field, TextInput } from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import { apiFetch } from "api/client";
import { updateRecord } from "lib/records";
import { toast } from "lib/toast";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";
import {
	repositoryEntries,
	repositoryFile,
	repositoryBranches,
	repositoryDefaultBranch,
	repositoryCommits,
	repositoryCommit,
} from "api/repository";
import {
	FileCode2,
	Folder,
	GitBranch,
	Check,
	ChevronDown,
} from "components/ui/icons";
import * as Popover from "components/ui/popup";
import {
	appendRepository,
	projectRepositories,
	repositoryLabel,
	hasRepository,
	DUPLICATE_REPOSITORY_MESSAGE,
} from "lib/project-repositories";

export default function RepositoryPanel({
	project,
	onSaved,
	showFiles = true,
	selectedRepository,
	onSelectRepository,
}) {
	const { user } = useAuth();
	const canManage = hasPermission(user, "manage_projects");
	const [opened, setOpened] = useState("");
	const [adding, setAdding] = useState(false);
	const [value, setValue] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [savedValue, setSavedValue] = useState(project.repo || "");
	useEffect(
		() => setSavedValue(project.repo || ""),
		[project.id, project.repo],
	);
	const repositories = projectRepositories(savedValue);
	const duplicate = hasRepository(savedValue, value);
	const selected =
		selectedRepository === undefined ? opened : selectedRepository;
	const select = (address) =>
		onSelectRepository ? onSelectRepository(address) : setOpened(address);
	const save = async (event) => {
		event.preventDefault();
		if (busy || !canManage || duplicate) return;
		setError("");
		setBusy(true);
		try {
			const result = await apiFetch(
				`/api/projects/${project.id}/repositories`,
				{ method: "POST", body: { url: value } },
			);
			setSavedValue(result.repo);
			setValue("");
			setAdding(false);
			toast.success("Репозиторий добавлен");
			try {
				await onSaved?.();
			} catch {
				toast.error(
					"Репозиторий сохранён, но обновить данные проекта не удалось. Обновите страницу.",
				);
			}
		} catch (reason) {
			setError(reason.message || "Не удалось сохранить репозиторий");
		} finally {
			setBusy(false);
		}
	};
	if (showFiles && selected)
		return (
			<div className="min-w-0 space-y-4">
				<ActionButton variant="ghost" onClick={() => select("")}>
					← Репозитории проекта
				</ActionButton>
				{repositories.includes(selected) ? (
					<RepositoryBrowser
						key={`${project.id}:${selected}`}
						address={selected}
					/>
				) : (
					<p role="status" className="text-sm">
						Репозиторий больше не доступен в этом проекте. Вернитесь
						к списку.
					</p>
				)}
			</div>
		);
	return (
		<section
			className="panel min-w-0 space-y-4"
			aria-label="Репозитории проекта"
		>
			<header className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="text-base font-semibold">
						Репозитории проекта
					</h2>
					<p className="mt-1 text-sm text-muted-foreground">
						В одном проекте можно подключить несколько репозиториев.
					</p>
				</div>
				{canManage && (
					<ActionButton
						aria-expanded={adding}
						disabled={busy}
						onClick={() => {
							setAdding((current) => !current);
							setError("");
						}}
					>
						{adding ? "Отмена" : "Добавить репозиторий"}
					</ActionButton>
				)}
			</header>
			{adding && canManage && (
				<form
					onSubmit={save}
					className="space-y-3 border-t pt-4"
					noValidate
				>
					<Field
						label="URL репозитория"
						hint={
							duplicate ? (
								<span role="status">
									{DUPLICATE_REPOSITORY_MESSAGE}
								</span>
							) : (
								"GitHub, GitLab, Bitbucket или собственный Git-сервер. Просмотр кода доступен для публичных GitHub и GitLab."
							)
						}
						error={duplicate ? "" : error}
					>
						<TextInput
							autoFocus
							type="url"
							required
							value={value}
							onChange={(event) => {
								setValue(event.target.value);
								setError("");
							}}
							disabled={busy}
							placeholder="https://github.com/owner/repository"
						/>
					</Field>
					<ActionButton
						type="submit"
						disabled={busy || duplicate || !value.trim()}
					>
						{busy ? "Сохраняем…" : "Добавить"}
					</ActionButton>
				</form>
			)}
			{repositories.length ? (
				<ul className="divide-y rounded-md border">
					{repositories.map((address) => (
						<li key={address}>
							{showFiles ? (
								<button
									type="button"
									className="flex w-full flex-wrap items-center justify-between gap-3 p-3 text-left"
									onClick={() => select(address)}
								>
									<span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
										<span className="block text-sm font-medium">
											{repositoryLabel(address)}
										</span>
										<span className="mt-1 block text-xs text-muted-foreground">
											{address}
										</span>
									</span>
									<span className="text-sm">
										Смотреть код →
									</span>
								</button>
							) : (
								<p className="break-all p-3 text-sm">
									{address}
								</p>
							)}
						</li>
					))}
				</ul>
			) : (
				<p className="text-sm text-muted-foreground">
					Репозитории пока не добавлены.
				</p>
			)}
		</section>
	);
}

function CommitDetails({ address, id, onBack }) {
	const [page, setPage] = useState(1);
	const [file, setFile] = useState(null);
	const [data, setData] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [revision, setRevision] = useState(0);
	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError("");
		setData(null);
		const request = file
			? repositoryFile(address, { path: file }, id, controller.signal)
			: repositoryCommit(address, id, page, controller.signal);
		request
			.then((value) => {
				if (!controller.signal.aborted) setData(value);
			})
			.catch((reason) => {
				if (!controller.signal.aborted)
					setError(
						reason instanceof TypeError
							? "Не удалось связаться с Git-сервисом."
							: reason.message,
					);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [address, id, page, file, revision]);
	const change = (next) => {
		setLoading(true);
		setData(null);
		setFile(next);
	};
	const statuses = {
		added: "Добавлен",
		removed: "Удалён",
		modified: "Изменён",
		renamed: "Переименован",
		copied: "Скопирован",
	};
	return (
		<section className="space-y-4" aria-label="Просмотр коммита">
			<div className="flex flex-wrap items-center gap-2">
				<ActionButton variant="outline" onClick={onBack}>
					К списку коммитов
				</ActionButton>
				{file && (
					<ActionButton variant="ghost" onClick={() => change(null)}>
						К изменениям
					</ActionButton>
				)}
				<code className="min-w-0 break-all text-xs">{id}</code>
			</div>
			{loading ? (
				<p role="status">Загружаем {file ? "файл" : "изменения"}…</p>
			) : error ? (
				<div role="alert" className="space-y-2">
					<p className="text-sm text-destructive">{error}</p>
					<ActionButton
						variant="outline"
						onClick={() => setRevision((value) => value + 1)}
					>
						Повторить
					</ActionButton>
				</div>
			) : file ? (
				<>
					<h4 className="break-all text-sm font-medium">
						{file} · версия {id.slice(0, 7)}
					</h4>
					<pre className="max-h-[60vh] overflow-auto rounded-md bg-[#111111] p-4 text-xs leading-relaxed text-[#f2f1ec]">
						<code>
							{typeof data === "string"
								? data || "Пустой файл"
								: ""}
						</code>
					</pre>
				</>
			) : (
				data && (
					<>
						<h4 className="whitespace-pre-wrap break-words text-base font-semibold">
							{data.message}
						</h4>
						<p className="text-sm text-muted-foreground">
							{data.author} ·{" "}
							{data.date
								? new Date(data.date).toLocaleString("ru-RU")
								: ""}
						</p>
						{data.files.map((item) => (
							<section
								key={item.path}
								className="min-w-0 overflow-hidden rounded-md border"
							>
								<header className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 p-3">
									<div className="min-w-0">
										<p className="break-all text-sm font-medium">
											{item.path}
										</p>
										<p className="text-xs text-muted-foreground">
											{statuses[item.status] ||
												item.status}
											{item.previous
												? ` · ранее ${item.previous}`
												: ""}
											{item.additions !== undefined
												? ` · +${item.additions} / −${item.deletions}`
												: ""}
										</p>
									</div>
									{item.status !== "removed" && (
										<ActionButton
											variant="ghost"
											onClick={() => change(item.path)}
										>
											Открыть файл
										</ActionButton>
									)}
								</header>
								{item.patch ? (
									<pre className="max-h-[50vh] overflow-auto py-3 text-xs leading-relaxed">
										<code>
											{item.patch
												.split("\n")
												.map((line, index) => (
													<span
														key={index}
														className={`block min-w-max px-3 ${line.startsWith("+") ? "bg-green-50 text-green-900" : line.startsWith("-") ? "bg-red-50 text-red-900" : line.startsWith("@@") ? "bg-blue-50 text-blue-900" : ""}`}
													>
														{line || " "}
														{"\n"}
													</span>
												))}
										</code>
									</pre>
								) : (
									<p className="p-3 text-sm text-muted-foreground">
										Git-сервис не предоставил текстовый
										diff: файл может быть двоичным или
										слишком большим.
									</p>
								)}
							</section>
						))}
						{!data.files.length && (
							<p className="text-sm text-muted-foreground">
								Изменённых файлов на этой странице нет.
							</p>
						)}
						<p className="text-xs text-muted-foreground">
							Diff отображается в объёме, предоставленном
							Git-сервисом; большие изменения могут быть
							сокращены.
						</p>
						<div className="flex gap-2">
							<ActionButton
								variant="outline"
								disabled={page === 1}
								onClick={() => {
									setLoading(true);
									setPage((value) => value - 1);
								}}
							>
								Предыдущие файлы
							</ActionButton>
							<ActionButton
								variant="outline"
								disabled={!data.more}
								onClick={() => {
									setLoading(true);
									setPage((value) => value + 1);
								}}
							>
								Следующие файлы
							</ActionButton>
						</div>
					</>
				)
			)}
		</section>
	);
}

function RepositoryBrowser({ address }) {
	const [branch, setBranch] = useState("");
	const [branchOpen, setBranchOpen] = useState(false);
	const [branchSearch, setBranchSearch] = useState("");
	const [branches, setBranches] = useState([]);
	const [branchPage, setBranchPage] = useState(1);
	const [moreBranches, setMoreBranches] = useState(false);
	const [branchError, setBranchError] = useState("");
	const [branchLoading, setBranchLoading] = useState(false);
	const [mode, setMode] = useState("files");
	const [commitPage, setCommitPage] = useState(1);
	const [commit, setCommit] = useState(null);
	const [path, setPath] = useState("");
	const [file, setFile] = useState(null);
	const [result, setResult] = useState(null);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(true);
	const [revision, setRevision] = useState(0);
	useEffect(() => {
		const controller = new AbortController();
		repositoryDefaultBranch(address, controller.signal)
			.then((name) => {
				if (!controller.signal.aborted)
					setBranch((current) => current || name || "");
			})
			.catch(() => {});
		return () => controller.abort();
	}, [address]);
	useEffect(() => {
		const controller = new AbortController();
		setBranchLoading(true);
		setBranchError("");
		repositoryBranches(address, branchPage, controller.signal)
			.then((data) => {
				if (controller.signal.aborted) return;
				setBranches((current) => [
					...new Set(
						branchPage === 1
							? data.names
							: [...current, ...data.names],
					),
				]);
				setMoreBranches(data.more);
			})
			.catch((reason) => {
				if (!controller.signal.aborted) setBranchError(reason.message);
			})
			.finally(() => {
				if (!controller.signal.aborted) setBranchLoading(false);
			});
		return () => controller.abort();
	}, [address, branchPage, revision]);
	useEffect(() => {
		if (commit) return;
		const controller = new AbortController();
		setLoading(true);
		setError("");
		setResult(null);
		const request =
			mode === "commits"
				? repositoryCommits(
						address,
						branch,
						commitPage,
						controller.signal,
					)
				: file
					? repositoryFile(address, file, branch, controller.signal)
					: repositoryEntries(
							address,
							path,
							branch,
							controller.signal,
						);
		request
			.then((data) => {
				if (!controller.signal.aborted) setResult(data);
			})
			.catch((reason) => {
				if (!controller.signal.aborted)
					setError(
						reason instanceof TypeError
							? "Не удалось связаться с Git-сервисом. Проверьте соединение и попробуйте ещё раз."
							: reason.message,
					);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [address, path, file, branch, revision, mode, commitPage, commit]);
	const switchMode = (next) => {
		setCommit(null);
		setLoading(true);
		setResult(null);
		setMode(next);
	};
	return (
		<section
			className="space-y-3 border-t pt-4"
			aria-label="Файлы репозитория"
		>
			<h3 className="text-base font-semibold">Файлы репозитория</h3>
			<p className="text-sm text-muted-foreground">
				Просмотр публичных файлов с Git-сервера. Редактирование и
				отправка коммитов пока не подключены.
			</p>
			<div className="flex flex-wrap items-start gap-2">
				<Popover.Root open={branchOpen} onOpenChange={setBranchOpen}>
					<Popover.Trigger
						className="ds-btn ds-btn-default max-w-full"
						aria-label={`Выбрать ветку: ${branch || "по умолчанию"}`}
					>
						<GitBranch aria-hidden="true" />
						<span className="min-w-0 truncate">
							{branch || "Ветка по умолчанию"}
						</span>
						<ChevronDown aria-hidden="true" />
					</Popover.Trigger>
					<Popover.Content
						role="dialog"
						aria-label="Выбор ветки"
						className="w-72 max-w-[calc(100vw-16px)] space-y-2 p-3"
					>
						<TextInput
							aria-label="Найти ветку"
							placeholder="Найти ветку…"
							value={branchSearch}
							onChange={(event) =>
								setBranchSearch(event.target.value)
							}
						/>
						<div className="max-h-60 overflow-auto">
							{branches
								.filter((name) =>
									name
										.toLowerCase()
										.includes(branchSearch.toLowerCase()),
								)
								.map((name) => (
									<button
										key={name}
										type="button"
										aria-pressed={name === branch}
										className="flex min-h-10 w-full items-center gap-2 rounded px-2 py-2 text-left text-sm leading-5"
										onClick={() => {
											setBranchOpen(false);
											if (name === branch) return;
											setCommit(null);
											setLoading(true);
											setResult(null);
											setBranch(name);
											setPath("");
											setFile(null);
											setCommitPage(1);
										}}
									>
										<span className="w-4 shrink-0">
											{name === branch && (
												<Check className="h-4 w-4" />
											)}
										</span>
										<span className="min-w-0 break-all">
											{name}
										</span>
									</button>
								))}
						</div>
						{branchLoading && (
							<p role="status" className="text-xs">
								Загружаем ветки…
							</p>
						)}
						{branchError && (
							<p
								role="alert"
								className="text-xs text-destructive"
							>
								{branchError}
							</p>
						)}
						{!branchLoading &&
							!branchError &&
							!branches.some((name) =>
								name
									.toLowerCase()
									.includes(branchSearch.toLowerCase()),
							) && (
								<p className="text-xs">
									Ветка не найдена среди загруженных.
								</p>
							)}
						{moreBranches && (
							<ActionButton
								variant="ghost"
								disabled={branchLoading}
								onClick={() =>
									setBranchPage((page) => page + 1)
								}
							>
								Ещё ветки
							</ActionButton>
						)}
						{branchError && (
							<ActionButton
								variant="ghost"
								onClick={() =>
									setRevision((value) => value + 1)
								}
							>
								Повторить
							</ActionButton>
						)}
					</Popover.Content>
				</Popover.Root>
				<ActionButton
					variant="ghost"
					aria-pressed={mode === "files"}
					onClick={() => mode !== "files" && switchMode("files")}
				>
					Файлы
				</ActionButton>
				<ActionButton
					variant="ghost"
					aria-pressed={mode === "commits"}
					onClick={() =>
						(mode !== "commits" || commit) && switchMode("commits")
					}
				>
					Коммиты
				</ActionButton>
			</div>
			{mode === "files" && (
				<div className="flex flex-wrap items-center gap-2 text-sm">
					<ActionButton
						variant="ghost"
						onClick={() => {
							setPath("");
							setFile(null);
						}}
					>
						Корень
					</ActionButton>
					{(path || file) && (
						<ActionButton
							variant="ghost"
							onClick={() =>
								file
									? setFile(null)
									: setPath(
											path
												.split("/")
												.slice(0, -1)
												.join("/"),
										)
							}
						>
							Назад
						</ActionButton>
					)}
					<span className="min-w-0 [overflow-wrap:anywhere]">
						{file?.path || path || "/"}
					</span>
				</div>
			)}
			{commit ? (
				<CommitDetails
					key={commit}
					address={address}
					id={commit}
					onBack={() => switchMode("commits")}
				/>
			) : loading ? (
				<p role="status" className="text-sm text-muted-foreground">
					Загружаем {mode === "commits" ? "коммиты" : "файлы"}…
				</p>
			) : error ? (
				<div role="alert" className="space-y-2">
					<p className="text-sm text-destructive">{error}</p>
					<ActionButton
						variant="outline"
						onClick={() => setRevision((value) => value + 1)}
					>
						Повторить
					</ActionButton>
				</div>
			) : mode === "commits" ? (
				<>
					<ul className="divide-y">
						{result?.items?.map((commit) => (
							<li key={commit.id} className="space-y-1 py-3">
								<button
									type="button"
									className="block break-words text-left text-sm font-medium hover:underline"
									onClick={() => setCommit(commit.id)}
								>
									{commit.message.split("\n")[0]}
								</button>
								<p className="text-xs text-muted-foreground">
									{commit.author} ·{" "}
									{commit.date
										? new Date(commit.date).toLocaleString(
												"ru-RU",
											)
										: ""}{" "}
									· <code>{commit.id.slice(0, 7)}</code>
								</p>
							</li>
						))}
					</ul>
					{!result?.items?.length && (
						<p className="text-sm text-muted-foreground">
							Коммитов нет.
						</p>
					)}
					<div className="flex items-center gap-2">
						<ActionButton
							variant="outline"
							disabled={commitPage === 1}
							onClick={() => {
								setLoading(true);
								setCommitPage((page) => page - 1);
							}}
						>
							Назад
						</ActionButton>
						<span className="text-sm">Страница {commitPage}</span>
						<ActionButton
							variant="outline"
							disabled={!result?.more}
							onClick={() => {
								setLoading(true);
								setCommitPage((page) => page + 1);
							}}
						>
							Далее
						</ActionButton>
					</div>
				</>
			) : file ? (
				<pre className="max-h-[60vh] overflow-auto rounded-md bg-[#111111] p-4 text-xs leading-relaxed text-[#f2f1ec]">
					<code>
						{typeof result === "string"
							? result || "Пустой файл"
							: "Загружаем файл…"}
					</code>
				</pre>
			) : (
				<>
					<ul className="max-h-[60vh] overflow-auto divide-y">
						{[...(result?.items || [])]
							.sort(
								(a, b) =>
									Number(b.type === "dir") -
										Number(a.type === "dir") ||
									a.name.localeCompare(b.name),
							)
							.map((item) => (
								<li key={item.path}>
									<button
										type="button"
										className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm disabled:opacity-50"
										disabled={
											!["dir", "file"].includes(item.type)
										}
										onClick={() =>
											item.type === "dir"
												? setPath(item.path)
												: setFile(item)
										}
									>
										{item.type === "dir" ? (
											<Folder
												aria-hidden="true"
												className="h-4 w-4 shrink-0"
											/>
										) : (
											<FileCode2
												aria-hidden="true"
												className="h-4 w-4 shrink-0"
											/>
										)}
										<span className="min-w-0 [overflow-wrap:anywhere]">
											{item.name}
										</span>
									</button>
								</li>
							))}
					</ul>
					{!result?.items?.length && (
						<p className="text-sm text-muted-foreground">
							В этой папке нет файлов.
						</p>
					)}
					{result?.truncated && (
						<p className="text-sm text-muted-foreground">
							Показаны первые 1000 записей. Полный список доступен
							на Git-сервере.
						</p>
					)}
				</>
			)}
		</section>
	);
}