import { useState } from "react";
import { Link } from "lib/navigation";
import { useCollection } from "hooks/useCollection";
import { createRecord, deleteRecord } from "lib/records";
import { useAuth } from "lib/AuthContext";
import { specializations } from "lib/roles";
import { DataBoundary } from "components/common/States";
import ActionButton from "components/common/ActionButton";
import {
	Field,
	TextInput,
	TextArea,
	SelectInput,
} from "components/common/FormFields";

export default function ProjectFiles({ projectId }) {
	const { user } = useAuth();
	const files = useCollection("CodeFile", {
		filter: { project_id: projectId },
		filterKey: projectId,
	});
	const [creating, setCreating] = useState(false);
	const [name, setName] = useState("");
	const [content, setContent] = useState("");
	const [stream, setStream] = useState(
		["frontend", "backend", "devops"].includes(user.role)
			? user.role
			: "backend",
	);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [removing, setRemoving] = useState(null);
	const manager = ["owner", "admin"].includes(user.workspace_role);
	const writable =
		manager ||
		specializations(user).some((role) =>
			["team_lead", "frontend", "backend", "devops", "dba"].includes(
				role,
			),
		);

	const save = async (event) => {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setError("");

		try {
			const language =
				{
					go: "Go",
					js: "JavaScript",
					jsx: "JavaScript",
					ts: "TypeScript",
					sql: "SQL",
					md: "Markdown",
					json: "JSON",
					yaml: "YAML",
					yml: "YAML",
				}[name.split(".").pop()] || "Text";
			await createRecord("CodeFile", {
				project_id: projectId,
				path: name.trim(),
				content,
				language,
				stream,
				branch: "main",
				status: "draft",
			});
			setCreating(false);
			setName("");
			setContent("");
			await files.reload();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	const remove = async () => {
		if (busy || !removing) return;
		setBusy(true);
		setError("");

		try {
			await deleteRecord("CodeFile", removing);
			setRemoving(null);
			await files.reload();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<section className="panel space-y-4">
			<header className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="text-base font-semibold">Файлы проекта</h2>
					<p className="mt-1 text-sm text-muted-foreground">
						Текстовые файлы рабочего пространства. Сохраняются в
						GoDevFlow.
					</p>
				</div>
				{writable && (
					<ActionButton
						variant="outline"
						onClick={() => setCreating((value) => !value)}
					>
						{creating ? "Закрыть форму" : "Создать файл"}
					</ActionButton>
				)}
			</header>
			{creating && (
				<form onSubmit={save} className="space-y-3 border-t pt-4">
					<Field label="Путь файла">
						<TextInput
							required
							maxLength={500}
							placeholder="src/main.go"
							value={name}
							onChange={(event) => setName(event.target.value)}
						/>
					</Field>
					<Field label="Направление">
						<SelectInput
							disabled={!manager}
							value={stream}
							onChange={(event) => setStream(event.target.value)}
							options={[
								{ value: "backend", label: "Backend" },
								{ value: "frontend", label: "Frontend" },
								{ value: "devops", label: "DevOps" },
							]}
						/>
					</Field>
					<Field label="Содержимое">
						<TextArea
							rows={12}
							className="font-mono"
							value={content}
							onChange={(event) => setContent(event.target.value)}
						/>
					</Field>
					<ActionButton type="submit" disabled={busy || !name.trim()}>
						{busy ? "Сохраняем…" : "Сохранить файл"}
					</ActionButton>
				</form>
			)}
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
			<DataBoundary
				loading={files.loading}
				error={files.error}
				onRetry={files.retry}
			>
				<ul className="divide-y">
					{files.items.map((file) => (
						<li
							key={file.id}
							className="flex flex-wrap items-center justify-between gap-3 py-3"
						>
							<Link
								className="min-w-0 flex-1 break-all text-sm font-medium hover:underline"
								to="/code/$fileId"
								params={{ fileId: file.id }}
							>
								{file.path}
								<span className="mt-1 block text-xs font-normal text-muted-foreground">
									{file.language} · {file.lines} строк ·{" "}
									{file.stream}
								</span>
							</Link>
							{writable &&
								(removing === file.id ? (
									<div className="flex flex-wrap items-center gap-2">
										<span className="text-sm">
											Удалить файл из проекта?
										</span>
										<ActionButton
											disabled={busy}
											onClick={remove}
										>
											Удалить
										</ActionButton>
										<ActionButton
											variant="outline"
											disabled={busy}
											onClick={() => setRemoving(null)}
										>
											Отмена
										</ActionButton>
									</div>
								) : (
									<ActionButton
										variant="outline"
										onClick={() => setRemoving(file.id)}
									>
										Удалить файл
									</ActionButton>
								))}
						</li>
					))}
				</ul>
				{!files.items.length && (
					<p className="py-4 text-sm text-muted-foreground">
						Файлов пока нет. Создайте первый файл проекта.
					</p>
				)}
			</DataBoundary>
		</section>
	);
}