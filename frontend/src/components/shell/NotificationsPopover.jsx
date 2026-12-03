import { useEffect, useState } from "react";
import * as Popover from "components/ui/popup";
import { Bell } from "components/ui/icons";
import {
	isNotificationEnabled,
	loadNotificationPrefs,
} from "lib/notificationPrefs";
import { relativeTime } from "lib/format";
import { useNotificationSound } from "hooks/useNotificationSound";
import { ErrorState, LoadingState } from "components/common/States";

const BADGES = {
	blocker: "Блокер",
	release: "Релиз",
	task: "Задача",
	defect: "Дефект",
};

export default function NotificationsPopover({
	items: all,
	loading,
	error,
	onRetry,
	onOpen,
	onMarkRead,
	onMarkAll,
	busy,
}) {
	const [prefs, setPrefs] = useState(loadNotificationPrefs);
	useNotificationSound(all, prefs, loading);
	const [visible, setVisible] = useState(20);
	useEffect(() => {
		const update = () => setPrefs(loadNotificationPrefs());
		window.addEventListener("godevflow-notification-prefs", update);
		return () =>
			window.removeEventListener("godevflow-notification-prefs", update);
	}, []);
	const enabled = all.filter((item) =>
		isNotificationEnabled(prefs, item.type),
	);
	const items = enabled;
	const unread = enabled.filter((item) => !item.read).length;
	return (
		<Popover.Root>
			<Popover.Trigger asChild>
				<button
					type="button"
					aria-label={
						unread
							? `Уведомления, непрочитанных: ${unread}`
							: "Уведомления"
					}
					className="gdf-icon-btn relative"
				>
					<Bell className="h-4 w-4" />
					{unread > 0 && (
						<span
							aria-hidden="true"
							className="num absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--risk)] px-1 text-[10px] font-semibold text-white"
						>
							{unread > 9 ? "9+" : unread}
						</span>
					)}
				</button>
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Content
					role="dialog"
					aria-label="Список уведомлений"
					align="end"
					sideOffset={8}
					collisionPadding={12}
					className="z-50 w-[min(380px,calc(100vw-24px))] rounded-md border border-border bg-popover p-2 text-foreground shadow-lg outline-none"
				>
					<div className="flex items-center justify-between px-3 pb-2 pt-2">
						<p className="text-[20px] font-semibold">Уведомления</p>
					</div>
					<div className="flex justify-end px-3 pb-1">
						{unread > 0 && (
							<button
								type="button"
								disabled={busy}
								onClick={onMarkAll}
								className="ds-btn ds-btn-subtle min-h-7 px-2 text-[13px]"
							>
								{busy
									? "Сохраняем…"
									: "Отметить все прочитанными"}
							</button>
						)}
					</div>
					<div className="scroll-thin max-h-[min(420px,60vh)] overflow-y-auto px-1">
						{loading ? (
							<div className="px-2">
								<LoadingState rows={3} />
							</div>
						) : error ? (
							<div className="px-2">
								<ErrorState
									title="Уведомления не загрузились"
									error={error}
									onRetry={onRetry}
								/>
							</div>
						) : items.length === 0 ? (
							<p className="px-2 py-8 text-center text-[13px] text-muted-foreground">
								Новых событий нет. Мы сообщим, когда что-то
								изменится.
							</p>
						) : (
							<ul className="divide-y">
								{items.slice(0, visible).map((item) => (
									<li
										key={item.id}
										className="flex flex-wrap items-start gap-1"
									>
										<Popover.Close asChild>
											<button
												type="button"
												onClick={() => onOpen(item)}
												className="min-w-0 basis-full rounded-md px-2 py-2.5 text-left [overflow-wrap:anywhere]"
											>
												<span className="flex items-center gap-2">
													{!item.read && (
														<span
															aria-label="Не прочитано"
															className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--risk)]"
														/>
													)}
													<span className="text-[12px] font-semibold text-muted-foreground">
														{BADGES[item.type] ||
															"Событие"}
													</span>
													<span className="num ml-auto text-[11px] text-muted-foreground">
														{relativeTime(
															item.created_at ||
																item.created_date,
														)}
													</span>
												</span>
												<span
													className={`mt-1 block text-[13px] leading-snug ${item.read ? "text-muted-foreground" : "font-medium"}`}
												>
													{item.title}
												</span>
												{item.body && (
													<span className="mt-0.5 line-clamp-2 block text-[12px] text-muted-foreground">
														{item.body}
													</span>
												)}
											</button>
										</Popover.Close>
										{!item.read && (
											<button
												type="button"
												disabled={busy}
												onClick={() =>
													onMarkRead(item.id)
												}
												aria-label={`Отметить прочитанным: ${item.title}`}
												className="mb-2 ml-auto shrink-0 rounded px-2 py-1 text-[12px] text-muted-foreground hover:text-foreground"
											>
												Прочитано
											</button>
										)}
									</li>
								))}
							</ul>
						)}
						{!loading && !error && items.length > visible && (
							<button
								type="button"
								className="ds-btn ds-btn-default my-2 w-full"
								onClick={() =>
									setVisible((count) => count + 20)
								}
							>
								Показать ещё ({items.length - visible})
							</button>
						)}
					</div>
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	);
}