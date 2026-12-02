import { useMemo, useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { Plus, Search } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import DocumentList from "components/common/DocumentList";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";

export const Route = createFileRoute("/_authed/docs/")({
	head: () => ({ meta: [{ title: "Документация — GoDevFlow" }] }),
	component: DocsPage,
});

const QA_TYPES = ["test_plan", "test_strategy", "checklist"];

function DocsPage() {
	const goCreate = useNavigate();
	const { user } = useAuth();
	const { items: members } = useCollection("TeamMember", { sort: "name" });
	const ownStream =
		{ frontend: "frontend", backend: "backend", qa: "qa", devops: "devops", dba: "database" }[
			user?.role
		] || null;
	const canSeeAllStreams = user?.role === "admin" || user?.role === "team_lead";
	const isQa = user?.role === "qa";
	const type = isQa ? "qa" : "all";
	const [query, setQuery] = useState("");

	const filter = useMemo(() => (type === "all" || type === "qa" ? undefined : { type }), [type]);
	const { items: docs, loading } = useCollection("Document", {
		filter,
		filterKey: type,
		sort: "-updated_date",
	});

	const visible = useMemo(() => {
		const needle = query.trim().toLowerCase();
		const ownNames = new Set(
			members.filter((member) => member.stream === ownStream).map((member) => member.name),
		);
		const byRole =
			canSeeAllStreams || !ownStream
				? docs
				: docs.filter((doc) => ownNames.has(doc.owner_name));
		const scoped = type === "qa" ? byRole.filter((doc) => QA_TYPES.includes(doc.type)) : byRole;
		if (!needle) return scoped;
		return scoped.filter(
			(doc) =>
				doc.title?.toLowerCase().includes(needle) ||
				doc.summary?.toLowerCase().includes(needle) ||
				doc.project_name?.toLowerCase().includes(needle),
		);
	}, [docs, members, query, type, ownStream, canSeeAllStreams]);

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
						<div key={key} className="h-14 animate-pulse rounded-xl bg-muted/60" />
					))}
				</div>
			) : (
				<DocumentList documents={visible} />
			)}
		</div>
	);
}
