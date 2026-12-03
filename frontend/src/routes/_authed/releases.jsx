import { useMemo, useState } from "react";
import { defineRoute as createFileRoute, useNavigate } from "lib/navigation";
import { Plus, Rocket } from "components/ui/icons";
import PageHeader from "components/common/PageHeader";
import ActionButton from "components/common/ActionButton";
import EmptyState from "components/common/EmptyState";
import ReleaseCard from "components/releases/ReleaseCard";
import { useCollection } from "hooks/useCollection";
import { releaseAction } from "api/releases";
import { toast } from "lib/toast";

export const Route = createFileRoute("/_authed/releases")({
	head: () => ({ meta: [{ title: "Релизы - GoDevFlow" }] }),
	component: ReleasesPage,
});

function ReleasesPage() {
	const navigate = useNavigate();
	const [busy, setBusy] = useState(false);

	const {
		items: releases,
		loading,
		reload,
	} = useCollection("Release", { sort: "-created_date" });

	const stats = useMemo(() => {
		const deployed = releases.filter(
			(release) => release.status === "deployed",
		).length;
		const blocked = releases.filter(
			(release) => release.status === "blocked",
		).length;
		return { deployed, blocked };
	}, [releases]);

	const recompute = async (release) => {
		setBusy(true);
		try {
			await releaseAction(release.id, "quality-gate");
			await reload();
		} catch (error) {
			toast.error(error.data?.reasons?.join("; ") || error.message);
		} finally {
			setBusy(false);
		}
	};

	const deploy = async (release) => {
		setBusy(true);
		try {
			await releaseAction(release.id, "deploy");
			await reload();
		} catch (error) {
			toast.error(error.message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-5">
			<PageHeader
				eyebrow="Поставка"
				title="Релизы и Quality Gate"
				description="Планирование поставок и история релизов. Проверка готовности и выкат требуют настроенного провайдера."
			>
				<ActionButton onClick={() => navigate({ to: "/releases/new" })}>
					<Plus className="h-3.5 w-3.5" />
					Новый релиз
				</ActionButton>
			</PageHeader>

			<div className="flex flex-wrap items-center gap-2">
				<span className="chip-idle">
					Всего релизов: {releases.length}
				</span>
				<span className="chip-ok">В Production: {stats.deployed}</span>
				{stats.blocked > 0 && (
					<span className="chip-risk">
						Заблокировано: {stats.blocked}
					</span>
				)}
			</div>

			{loading ? (
				<div className="grid gap-4 xl:grid-cols-2">
					{[0, 1, 2].map((key) => (
						<div
							key={key}
							className="h-64 animate-pulse rounded-2xl bg-muted/60"
						/>
					))}
				</div>
			) : releases.length === 0 ? (
				<EmptyState
					icon={Rocket}
					title="Релизов пока нет"
					hint="Создайте релиз и запустите проверку Quality Gate."
				/>
			) : (
				<div className="grid gap-4 xl:grid-cols-2">
					{releases.map((release) => (
						<ReleaseCard
							key={release.id}
							release={release}
							onRecompute={recompute}
							onDeploy={deploy}
							busy={busy}
						/>
					))}
				</div>
			)}
		</div>
	);
}