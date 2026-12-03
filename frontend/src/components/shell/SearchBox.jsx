import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "lib/navigation";
import { FolderKanban, ListChecks, Search } from "components/ui/icons";
import { useCollection } from "hooks/useCollection";
import { cn } from "lib/utils";

function useResults(query) {
	const tasksQuery = useCollection("Task", {
		enabled: Boolean(query.trim()),
	});
	const projectsQuery = useCollection("Project", {
		sort: "name",
		enabled: Boolean(query.trim()),
	});
	const { items: tasks, loading: tasksLoading } = tasksQuery;
	const { items: projects, loading: projectsLoading } = projectsQuery;
	const term = query.trim().toLowerCase();
	const results = useMemo(() => {
		if (!term) return [];
		const taskHits = tasks
			.filter(
				(task) =>
					task.issue_key?.toLowerCase().includes(term) ||
					task.title?.toLowerCase().includes(term),
			)
			.slice(0, 6)
			.map((task) => ({
				id: `t-${task.id}`,
				kind: "task",
				label: task.title,
				meta: task.issue_key || "Задача",
				target: { to: "/tasks/$taskId", params: { taskId: task.id } },
			}));
		const projectHits = projects
			.filter(
				(project) =>
					project.name?.toLowerCase().includes(term) ||
					project.key?.toLowerCase().includes(term),
			)
			.slice(0, 4)
			.map((project) => ({
				id: `p-${project.id}`,
				kind: "project",
				label: project.name,
				meta: project.key || "Проект",
				target: {
					to: "/projects/$projectId",
					params: { projectId: project.id },
				},
			}));
		return [...taskHits, ...projectHits];
	}, [term, tasks, projects]);
	return {
		results,
		loading: tasksLoading || projectsLoading,
		error: tasksQuery.error || projectsQuery.error,
		retry: () => {
			void tasksQuery.retry();
			void projectsQuery.retry();
		},
	};
}

function SearchField({ autoFocus = false, onDone, className }) {
	const navigate = useNavigate();
	const [query, setQuery] = useState("");
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const { results, loading, error, retry } = useResults(query);
	const listId = useId();
	const rootRef = useRef(null);

	useEffect(() => setActive(0), [query]);
	useEffect(() => {
		const close = (event) =>
			!rootRef.current?.contains(event.target) && setOpen(false);
		document.addEventListener("pointerdown", close);
		return () => document.removeEventListener("pointerdown", close);
	}, []);

	const go = (result) => {
		if (result) navigate(result.target);
		else navigate({ to: "/tasks/list" });
		setQuery("");
		setOpen(false);
		onDone?.();
	};

	const onKeyDown = (event) => {
		if (event.key === "ArrowDown") {
			event.preventDefault();
			setOpen(true);
			setActive((i) => Math.max(0, Math.min(i + 1, results.length - 1)));
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			setActive((i) => Math.max(i - 1, 0));
		} else if (
			event.key === "Enter" &&
			query.trim() &&
			!loading &&
			!error
		) {
			event.preventDefault();
			go(results[active]);
		} else if (event.key === "Escape" && open) {
			event.stopPropagation();
			setOpen(false);
		}
	};

	const showList = open && query.trim();

	return (
		<div ref={rootRef} className={cn("relative", className)}>
			<label
				className="search-field flex h-10 items-center gap-2 px-3.5"
				onPointerDown={(event) =>
					(event.currentTarget.dataset.pointer = "true")
				}
				onKeyDown={(event) =>
					delete event.currentTarget.dataset.pointer
				}
				onBlur={(event) => delete event.currentTarget.dataset.pointer}
			>
				<Search
					aria-hidden="true"
					className="h-4 w-4 shrink-0 text-muted-foreground"
				/>
				<span className="sr-only">Поиск задач и проектов</span>
				<input
					role="combobox"
					aria-expanded={Boolean(showList)}
					aria-controls={listId}
					aria-autocomplete="list"
					aria-activedescendant={
						showList && results[active]
							? `${listId}-${active}`
							: undefined
					}
					autoFocus={autoFocus}
					value={query}
					onChange={(event) => {
						setQuery(event.target.value);
						setOpen(true);
					}}
					onFocus={() => setOpen(true)}
					onKeyDown={onKeyDown}
					placeholder="Поиск задач и проектов"
					className="h-full w-full min-w-0 text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
				/>
			</label>
			{showList && (
				<div className="absolute inset-x-0 top-12 z-50 max-h-[60dvh] overflow-y-auto rounded-md border border-border bg-popover shadow-lg">
					{error && (
						<div role="alert" className="p-3 text-sm">
							Не удалось загрузить результаты.{" "}
							<button
								type="button"
								className="underline"
								onClick={retry}
							>
								Повторить поиск
							</button>
						</div>
					)}
					<ul
						id={listId}
						role="listbox"
						aria-label="Результаты поиска"
						className="p-1.5"
					>
						{loading && (
							<li className="px-3 py-3 text-[13px] text-muted-foreground">
								Ищем…
							</li>
						)}
						{!loading && !error && results.length === 0 && (
							<li className="px-3 py-3 text-[13px] text-muted-foreground">
								Ничего не найдено. Enter - открыть список задач.
							</li>
						)}
						{results.map((result, index) => {
							const Icon =
								result.kind === "task"
									? ListChecks
									: FolderKanban;
							return (
								<li
									key={result.id}
									id={`${listId}-${index}`}
									role="option"
									aria-selected={index === active}
									onPointerDown={(event) =>
										event.preventDefault()
									}
									onClick={() => go(result)}
									onMouseEnter={() => setActive(index)}
									className={cn(
										"flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px]",
										index === active &&
											"bg-foreground/[0.06]",
									)}
								>
									<Icon
										aria-hidden="true"
										className="h-4 w-4 shrink-0 text-muted-foreground"
									/>
									<span
										title={result.label}
										className="min-w-0 flex-1 truncate"
									>
										{result.label}
									</span>
									<span
										title={result.meta}
										className="num max-w-[35%] truncate text-[11px] text-muted-foreground"
									>
										{result.meta}
									</span>
								</li>
							);
						})}
					</ul>
				</div>
			)}
		</div>
	);
}

export default function SearchBox() {
	return <SearchField />;
}