import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { dismissToast, getToasts, subscribeToasts } from "lib/toast";

function Toast({ message }) {
	const timer = useRef();
	const pause = useCallback(() => window.clearTimeout(timer.current), []);
	const resume = useCallback(() => {
		pause();
		if (message.kind !== "error" && !message.action)
			timer.current = window.setTimeout(
				() => dismissToast(message.id),
				7000,
			);
	}, [message.kind, message.action, message.id, pause]);
	useEffect(() => {
		resume();
		return pause;
	}, [resume, pause]);
	return (
		<li
			className="app-toast"
			data-kind={message.kind}
			onMouseEnter={pause}
			onMouseLeave={resume}
			onFocus={pause}
			onBlur={resume}
		>
			<div role={message.kind === "error" ? "alert" : "status"}>
				<p>{message.text}</p>
				{message.description && (
					<p className="app-toast-description">
						{message.description}
					</p>
				)}
			</div>
			{message.action && (
				<button
					type="button"
					onClick={() => {
						message.action.onClick();
						dismissToast(message.id);
					}}
				>
					{message.action.label}
				</button>
			)}
			<button
				type="button"
				className="app-toast-close"
				aria-label="Закрыть уведомление"
				onClick={() => dismissToast(message.id)}
			>
				×
			</button>
		</li>
	);
}

export function Toaster() {
	const messages = useSyncExternalStore(subscribeToasts, getToasts);
	return (
		<ol className="app-toasts" aria-label="Сообщения приложения">
			{messages.map((message) => (
				<Toast key={message.id} message={message} />
			))}
		</ol>
	);
}