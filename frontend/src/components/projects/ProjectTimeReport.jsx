import { useEffect, useState } from "react";
import { apiFetch } from "api/client";
import { DataBoundary } from "components/common/States";
import ActionButton from "components/common/ActionButton";

const hours = (value) =>
	Number(value || 0).toLocaleString("ru-RU", { maximumFractionDigits: 2 });

export default function ProjectTimeReport({ projectId }) {
	const [report, setReport] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);
	const [revision, setRevision] = useState(0);
	useEffect(() => {
		const controller = new AbortController();
		setLoading(true);
		setError(null);
		apiFetch(`/api/projects/${encodeURIComponent(projectId)}/time-report`, {
			signal: controller.signal,
		})
			.then((value) => {
				if (!controller.signal.aborted) setReport(value);
			})
			.catch((reason) => {
				if (!controller.signal.aborted) setError(reason);
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [projectId, revision]);
	const reload = () => setRevision((value) => value + 1);
	return (
		<section className="panel space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h2 className="text-lg font-semibold">Учёт времени проекта</h2>
				<ActionButton
					variant="outline"
					disabled={loading}
					onClick={reload}
				>
					Обновить
				</ActionButton>
			</div>
			<p className="text-sm text-muted-foreground">
				Итоги рассчитаны сервером по доступным вам задачам и релизам,
				включая архивные записи. Подзадачи учитываются отдельно; часы
				релиза добавляются к часам задач.
			</p>
			<DataBoundary loading={loading} error={error} onRetry={reload}>
				{report && (
					<>
						<p>
							Всего учтено:{" "}
							<strong>
								{hours(
									report.task_hours + report.release_hours,
								)}{" "}
								ч
							</strong>
						</p>
						<div className="overflow-x-auto">
							<table className="w-full text-left text-sm">
								<caption className="sr-only">
									Время по типам записей проекта
								</caption>
								<thead>
									<tr>
										<th scope="col" className="p-2">
											Записи
										</th>
										<th scope="col" className="p-2">
											Количество
										</th>
										<th scope="col" className="p-2">
											Оценка, ч
										</th>
										<th scope="col" className="p-2">
											Учтено, ч
										</th>
									</tr>
								</thead>
								<tbody>
									<tr className="border-t">
										<th
											scope="row"
											className="p-2 font-normal"
										>
											Задачи
										</th>
										<td className="p-2">
											{report.task_count}
										</td>
										<td className="p-2">
											{hours(report.estimate_hours)}
										</td>
										<td className="p-2">
											{hours(report.task_hours)}
										</td>
									</tr>
									<tr className="border-t">
										<th
											scope="row"
											className="p-2 font-normal"
										>
											Релизы
										</th>
										<td className="p-2">
											{report.release_count}
										</td>
										<td className="p-2">-</td>
										<td className="p-2">
											{hours(report.release_hours)}
										</td>
									</tr>
								</tbody>
							</table>
						</div>
					</>
				)}
			</DataBoundary>
		</section>
	);
}
