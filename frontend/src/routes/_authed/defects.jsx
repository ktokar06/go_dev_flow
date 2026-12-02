import { useMemo } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { Bug, Plus } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import KanbanBoard from "components/board/KanbanBoard";
import DefectCard from "components/defects/DefectCard";
import { useCollection } from "hooks/useCollection";
import { createRecord, updateRecord } from "lib/records";
import { useAuth } from "lib/AuthContext";
import { toast } from "lib/toast";
import { DEFECT_STATUS } from "lib/labels";
import { ROLE_STREAM } from "hooks/useRoleStream";

export const Route = createFileRoute("/_authed/defects")({
	head: () => ({ meta: [{ title: "Дефекты — GoDevFlow" }] }),
	component: DefectsPage,
});

const COLUMNS = Object.entries(DEFECT_STATUS).map(([key, item]) => ({ key, label: item.label }));

function DefectsPage() {
	const navigate = useNavigate();
	const { user } = useAuth();
	const {
		items: defects,
		loading,
		setItems,
	} = useCollection("Defect", { sort: "-created_date" });
	const ownStream = user?.role === "qa" ? null : ROLE_STREAM[user?.role] || null;
	const canSeeAllStreams = user?.role === "admin" || user?.role === "team_lead";
	const visible = useMemo(
		() =>
			defects.filter(
				(defect) => canSeeAllStreams || !ownStream || defect.stream === ownStream,
			),
		[defects, canSeeAllStreams, ownStream],
	);

	const move = async (defect, status) => {
		if (defect.status === status) return;
		const previous = defects;
		setItems((prev) =>
			prev.map((item) => (item.id === defect.id ? { ...item, status } : item)),
		);
		try {
			await updateRecord("Defect", defect.id, { status });
			createRecord("DefectHistory", {
				defect_id: defect.id,
				author_name: user?.full_name || user?.email || "Участник команды",
				action: "status",
				from_value: defect.status,
				to_value: status,
			}).catch(() => {});
			toast.success(`«${defect.title}» → ${DEFECT_STATUS[status]?.label || status}`);
		} catch (error) {
			setItems(previous);
			toast.error(`Статус не сохранён: ${error?.message || "ошибка сервера"}`);
		}
	};

	return (
		<div className="space-y-5">
			<PageHeader
				eyebrow="Поставка"
				title="Дефекты"
				description="Перетаскивайте карточки между колонками — статус сохранится сразу."
			>
				<ActionButton onClick={() => navigate({ to: "/defects/new" })}>
					<Plus /> Новый дефект
				</ActionButton>
			</PageHeader>

			{loading ? (
				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
					{COLUMNS.map((column) => (
						<div
							key={column.key}
							className="h-56 animate-pulse rounded-2xl bg-muted/50"
						/>
					))}
				</div>
			) : visible.length === 0 ? (
				<EmptyState
					icon={Bug}
					title="Дефектов нет"
					hint="По выбранным фильтрам дефектов не найдено."
				/>
			) : (
				<KanbanBoard
					columns={COLUMNS}
					items={visible}
					statusOf={(defect) => defect.status}
					onMove={move}
					columnsClassName="grid-cols-[repeat(5,minmax(240px,1fr))]"
					renderCard={(defect) => <DefectCard defect={defect} />}
				/>
			)}
		</div>
	);
}
