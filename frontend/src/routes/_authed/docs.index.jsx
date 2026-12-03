import { useMemo, useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { Plus, Search } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import DocumentList from "components/common/DocumentList";
import { useCollection } from "hooks/useCollection";

export const Route = createFileRoute("/_authed/docs/")({
	head: () => ({ meta: [{ title: "Документация - GoDevFlow" }] }),
	component: DocsPage,
});

function DocsPage() {
	const goCreate = useNavigate();
	const [query, setQuery] = useState("");
	const { items: docs, loading } = useCollection("Document", {
		sort: "-updated_date",
	});

	const visible = useMemo(() => {
		const needle = query.trim().toLowerCase();
		if (!needle) return docs;
		return docs.filter(
			(doc) =>
				doc.title?.toLowerCase().includes(needle) ||
				doc.summary?.toLowerCase().includes(needle) ||
				doc.project_name?.toLowerCase().includes(needle),
		);
	}, [docs, query]);

	return (
		<div className="space-y-5">
			<PageHeader title="Документация">
				<ActionButton onClick={() => goCreate({ to: "/docs/new" })}>
					<Plus className="h-3.5 w-3.5" />
					Новый документ
				</ActionButton>
			</PageHeader>

			<div className="flex flex-wrap items-center gap-2">
				<div className="relative min-w-[220px] flex-1 sm:max-w-xs">
					<Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
					<input
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder="Поиск по документам"
						style={{ paddingLeft: 32 }}
						className="h-8 w-full text-[14px]"
					/>
				</div>
			</div>

			{loading ? (
				<div className="space-y-2">
					{[0, 1, 2, 3].map((key) => (
						<div
							key={key}
							className="h-14 animate-pulse rounded-xl bg-muted/60"
						/>
					))}
				</div>
			) : (
				<DocumentList documents={visible} />
			)}
		</div>
	);
}