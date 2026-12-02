import { defineRoute as createFileRoute, Link } from "lib/navigation";
import { MessageSquare, Plus } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import EmptyState from "components/common/EmptyState";
import StatusChip from "components/common/StatusChip";
import { DataBoundary } from "components/common/States";
import { useCollection } from "hooks/useCollection";

export const Route = createFileRoute("/_authed/requests")({
	head: () => ({ meta: [{ title: "Запросы — GoDevFlow" }] }),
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
	message: "Сообщение Team Lead",
};

function RequestsPage() {
	const { items, loading, error, retry } = useCollection("AccessRequest", {
		sort: "-created_at",
	});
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
								<Link to="/requests/new" className="ds-btn ds-btn-default">
									Создать запрос
								</Link>
							}
						/>
					}
				>
					<div className="mt-4 divide-y divide-border">
						{items.map((item) => (
							<article key={item.id} className="py-3">
								<div className="flex flex-wrap items-center gap-2">
									<span className="chip-idle">
										{TYPES[item.type] || item.type}
									</span>
									<StatusChip map={STATUS} value={item.status || "pending"} />
									<span className="ml-auto text-xs text-muted-foreground">
										{String(item.created_at || "").slice(0, 10)}
									</span>
								</div>
								<h3 className="mt-2 text-sm font-medium">{item.subject}</h3>
								<p className="mt-1 text-sm text-muted-foreground">{item.message}</p>
								<p className="mt-1 text-xs text-muted-foreground">
									Получатель: {item.recipient_email || "Ответственный сотрудник"}
								</p>
							</article>
						))}
					</div>
				</DataBoundary>
			</section>
		</div>
	);
}
