import { Link, defineRoute as createFileRoute } from "lib/navigation";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { createRecord } from "lib/records";
import { DataBoundary } from "components/common/States";
import TaskEditor, { SubtaskForm } from "components/tasks/TaskEditor";
import WorklogPanel from "components/workitem/WorklogPanel";
import IssueActivity from "components/workitem/IssueActivity";
import { StatusLozenge, PriorityIcon } from "components/workitem/IssueBits";
import EmptyState from "components/common/EmptyState";

export const Route = createFileRoute("/_authed/tasks_/$taskId")({
	head: () => ({ meta: [{ title: "Задача - GoDevFlow" }] }),
	component: TaskDetailPage,
});

function TaskDetailPage() {
	const { taskId } = Route.useParams();
	const { user } = useAuth();
	const taskData = useCollection("Task", { id: taskId });
	const comments = useCollection("TaskComment", {
		filter: { task_id: taskId },
		filterKey: taskId,
	});
	const history = useCollection("TaskHistory", {
		filter: { task_id: taskId },
		filterKey: taskId,
	});
	const children = useCollection("Task", {
		filter: { parent_id: taskId },
		filterKey: taskId,
	});
	const reload = async () => {
		await taskData.reload();
		await history.reload();
	};
	const task = taskData.items[0];
	return (
		<div className="min-w-0 space-y-5">
			<Link to="/tasks" className="ds-btn ds-btn-subtle">
				← К доске
			</Link>
			<DataBoundary
				loading={taskData.loading}
				error={taskData.error?.status === 404 ? null : taskData.error}
				onRetry={taskData.retry}
			>
				{task ? (
					<>
						<div className="space-y-3">
							<p className="text-xs text-muted-foreground">
								{task.issue_key || "Задача"}
							</p>
							<h1 className="break-words text-2xl font-semibold">
								{task.title}
							</h1>
							<StatusLozenge status={task.status} />
						</div>
						<TaskEditor
							key={task.id}
							task={task}
							onSaved={reload}
						/>
						<div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
							<div className="min-w-0 space-y-5">
								<section className="space-y-2">
									<h2 className="font-semibold">Описание</h2>
									<p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
										{task.description ||
											"Описание не заполнено."}
									</p>
								</section>
								<section className="space-y-3">
									<h2 className="font-semibold">Подзадачи</h2>
									<DataBoundary
										loading={children.loading}
										error={children.error}
										onRetry={children.retry}
									>
										<ul>
											{children.items.map((child) => (
												<li key={child.id}>
													<Link
														to="/tasks/$taskId"
														params={{
															taskId: child.id,
														}}
													>
														{child.title}
													</Link>
												</li>
											))}
										</ul>
										{!children.items.length && (
											<p className="text-sm text-muted-foreground">
												Подзадач пока нет.
											</p>
										)}
									</DataBoundary>
									<SubtaskForm
										task={task}
										onSaved={children.reload}
									/>
								</section>
								<DataBoundary
									loading={comments.loading}
									error={comments.error}
									onRetry={comments.retry}
								>
									<DataBoundary
										loading={history.loading}
										error={history.error}
										onRetry={history.retry}
									>
										<IssueActivity
											comments={comments.items}
											history={history.items}
											currentUser={
												user?.full_name || user?.email
											}
											onComment={async (body) => {
												await createRecord(
													"TaskComment",
													{ task_id: taskId, body },
												);
												await comments.reload();
											}}
										/>
									</DataBoundary>
								</DataBoundary>
							</div>
							<aside className="min-w-0 space-y-4">
								<dl className="panel space-y-3 text-sm [overflow-wrap:anywhere]">
									<div>
										<dt className="text-muted-foreground">
											Исполнитель
										</dt>
										<dd>
											{task.assignee_name ||
												"Не назначен"}
										</dd>
									</div>
									<div>
										<dt className="text-muted-foreground">
											Приоритет
										</dt>
										<dd className="flex items-center gap-2">
											<PriorityIcon
												priority={task.priority}
											/>
											{task.priority || "-"}
										</dd>
									</div>
									<div>
										<dt className="text-muted-foreground">
											Проект
										</dt>
										<dd>
											{task.project_id ? (
												<Link
													to="/projects/$projectId"
													params={{
														projectId:
															task.project_id,
													}}
												>
													{task.project_name ||
														"Открыть проект"}
												</Link>
											) : (
												"Без проекта"
											)}
										</dd>
									</div>
								</dl>
								<WorklogPanel id={taskId} onSaved={reload} />
							</aside>
						</div>
					</>
				) : (
					<EmptyState
						title="Задача не найдена"
						hint="Возможно, она была удалена или ссылка устарела."
					/>
				)}
			</DataBoundary>
		</div>
	);
}