import { defineRoute as createFileRoute, Link } from "lib/navigation";
import { MessageSquare, Plus } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import { DataBoundary } from "components/common/States";
import { useCollection } from "hooks/useCollection";
import { useState } from "react";
import { useAuth } from "lib/AuthContext";
import { updateRecord } from "lib/records";
import ActionButton from "components/common/ActionButton";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";

export const Route = createFileRoute("/_authed/requests")({
	head: () => ({ meta: [{ title: "Запросы - GoDevFlow" }] }),
	component: RequestsPage,
});
const STATUS = {
	pending: { label: "На рассмотрении", className: "chip-warn" },
	approved: { label: "Одобрен", className: "chip-ok" },
	rejected: { label: "Отклонён", className: "chip-risk" },
};
const TYPES = {
	access: "Доступ к данным",
	document: "Добавить документ",
	feature: "Добавить блок",
	message: "Сообщение руководителю",
};

function RequestsPage() {
	const { user } = useAuth();
	const [selected, setSelected] = useState(null);
	const { items, loading, error, retry, reload } = useCollection(
		"AccessRequest",
		{
			sort: "-created_at",
		},
	);
	const current = items.find((item) => item.id === selected);
	return (
		<div className="space-y-5">
			<PageHeader title="Запросы">
				<Link to="/requests/new" className="ds-btn ds-btn-primary">
					<Plus className="h-4 w-4" /> Новый запрос
				</Link>
			</PageHeader>
			<section className="panel p-4">
				<h2 className="text-sm font-semibold">История запросов</h2>
				<DataBoundary
					loading={loading}
					error={error}
					onRetry={retry}
					empty={!items.length}
					emptyState={
						<EmptyState
							bare
							tall
							className="items-center text-center"
							icon={MessageSquare}
							title="Запросов пока нет"
							action={
								<Link
									to="/requests/new"
									className="ds-btn ds-btn-default"
								>
									Создать запрос
								</Link>
							}
						/>
					}
				>
					<div className="mt-4 divide-y divide-border">
						{items.map((item) => (
							<article
								key={item.id}
								className="py-3 cursor-pointer"
								onClick={(event) => {
									if (
										!event.target.closest(
											"button, a, textarea, input",
										)
									)
										setSelected(item.id);
								}}
							>
								<button
									type="button"
									className="flex w-full flex-wrap items-center gap-2 text-left"
									onClick={() => setSelected(item.id)}
									aria-label={`Открыть запрос: ${item.subject || TYPES[item.type]}`}
								>
									<span className="chip-idle">
										{TYPES[item.type] || item.type}
									</span>
									<StatusChip
										map={STATUS}
										value={item.status || "pending"}
									/>
									<span className="ml-auto text-xs text-muted-foreground">
										{String(item.created_at || "").slice(
											0,
											10,
										)}
									</span>
								</button>
								<h3 className="mt-2 text-sm font-medium">
									{item.subject}
								</h3>
								<p className="mt-1 text-sm text-muted-foreground">
									{item.message}
								</p>
								<p className="mt-1 text-xs text-muted-foreground">
									Получатель:{" "}
									{item.recipient_email ||
										"Ответственный сотрудник"}
								</p>
								{item.decision_note && (
									<p className="mt-2 text-sm">
										Ответ: {item.decision_note}
									</p>
								)}
								{item.status === "pending" &&
									item.recipient_email === user?.email &&
									item.requester_id !== user?.id &&
									["owner", "admin"].includes(
										user?.workspace_role,
									) && (
										<RequestDecision
											item={item}
											onSaved={reload}
										/>
									)}
							</article>
						))}
					</div>
				</DataBoundary>
			</section>
			<Dialog
				open={Boolean(current)}
				onOpenChange={(open) => {
					if (!open) setSelected(null);
				}}
			>
				<DialogContent className="app-dialog space-y-4 p-6">
					{current && (
						<>
							<DialogHeader>
								<DialogTitle>
									{current.subject ||
										TYPES[current.type] ||
										"Запрос"}
								</DialogTitle>
							</DialogHeader>
							<StatusChip
								map={STATUS}
								value={current.status || "pending"}
							/>
							<dl className="space-y-3 text-sm">
								<div>
									<dt>Тип</dt>
									<dd>
										{TYPES[current.type] || current.type}
									</dd>
								</div>
								<div>
									<dt>Ресурс</dt>
									<dd className="break-words">
										{current.resource || "Не указан"}
									</dd>
								</div>
								<div>
									<dt>Получатель</dt>
									<dd>
										{current.recipient_email ||
											"Ответственный сотрудник"}
									</dd>
								</div>
								<div>
									<dt>Сообщение</dt>
									<dd className="whitespace-pre-wrap break-words">
										{current.message || "Без сообщения"}
									</dd>
								</div>
								{current.decision_note && (
									<div>
										<dt>Ответ</dt>
										<dd className="whitespace-pre-wrap break-words">
											{current.decision_note}
										</dd>
									</div>
								)}
							</dl>
						</>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}

function RequestDecision({ item, onSaved }) {
	const [note, setNote] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const decide = async (status) => {
		setBusy(true);
		setError("");
		try {
			await updateRecord("AccessRequest", item.id, {
				status,
				decision_note: note.trim(),
			});
			await onSaved();
		} catch (reason) {
			setError(reason.message);
		} finally {
			setBusy(false);
		}
	};
	return (
		<div className="mt-3 space-y-2">
			<label className="block text-sm">
				Ответ на запрос
				<textarea
					className="mt-1 w-full rounded border p-2"
					value={note}
					onChange={(event) => setNote(event.target.value)}
					maxLength={2000}
				/>
			</label>
			<p className="text-xs text-muted-foreground">
				Одобрение фиксирует решение. Назначение роли или добавление
				ресурса выполняется в настройках пространства и интеграции.
			</p>
			<div className="flex gap-2">
				<ActionButton
					disabled={busy || !note.trim()}
					onClick={() => decide("approved")}
				>
					Одобрить
				</ActionButton>
				<ActionButton
					variant="outline"
					disabled={busy || !note.trim()}
					onClick={() => decide("rejected")}
				>
					Отклонить
				</ActionButton>
			</div>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
}