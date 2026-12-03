import { Home, RefreshCw } from "components/ui/icons";
import { useState } from "react";
import { Link, useRouter } from "lib/navigation";
import ActionButton from "components/common/ActionButton";

const CONFIG = {
	403: {
		title: "Доступ закрыт",
		text: "У этого пользователя пока нет нужного уровня доступа.",
	},
	404: {
		title: "Страница не найдена",
		text: "Проверьте адрес страницы или вернитесь на главную.",
	},
	429: {
		title: "Слишком много запросов",
		text: "Система получила больше запросов, чем успевает обработать.",
	},
	500: {
		title: "Сбой на стороне сервера",
		text: "Сервис столкнулся с неожиданной ошибкой.",
	},
	502: {
		title: "Bad Gateway",
		text: "Веб-сервер не получил корректный ответ от API. Попробуйте ещё раз через некоторое время.",
	},
	503: {
		title: "Сервис временно недоступен",
		text: "API сейчас недоступен. Повторите попытку позже.",
	},
	offline: {
		title: "Сервис недоступен",
		text: "Не удалось получить ответ от API. Проверь соединение и попробуй снова.",
	},
};

export function DefaultCatchBoundary({ error }) {
	const router = useRouter();
	const status =
		error?.status || error?.statusCode || error?.data?.status || 500;
	return (
		<StatusError
			status={status}
			error={error}
			onRetry={() => router.invalidate()}
		/>
	);
}

export function NotFound({ children }) {
	return (
		<StatusError
			status={404}
			error={children ? { message: children } : undefined}
		/>
	);
}

export default function StatusError({ status, error, onRetry }) {
	const [retrying, setRetrying] = useState(false);
	const [retryFailed, setRetryFailed] = useState(false);
	async function retry() {
		if (retrying) return;
		setRetrying(true);
		setRetryFailed(false);
		try {
			if (onRetry) await onRetry();
			else window.location.reload();
		} catch {
			setRetryFailed(true);
		} finally {
			setRetrying(false);
		}
	}
	const code = Number(status);
	const config = CONFIG[code] || CONFIG[status] || CONFIG[500];
	const message =
		![502, 503].includes(code) &&
		error?.message &&
		!/unexpected|failed|request/i.test(error.message)
			? error.message
			: config.text;

	return (
		<div className="flex min-h-[85vh] items-center justify-center bg-background px-6 py-12">
			<section
				aria-labelledby="error-title"
				className="w-full max-w-xl py-6 text-left sm:py-8"
			>
				<h1
					id="error-title"
					className="text-[40px] font-medium tracking-tight"
				>
					{config.title}
				</h1>
				<p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted-foreground">
					{message}
				</p>
				{code === 502 && (
					<ol
						aria-label="Состояние соединения"
						className="my-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm"
					>
						<li className="text-[var(--ds-text-success)]">
							Веб-интерфейс доступен
						</li>
						<li
							aria-hidden="true"
							className="text-muted-foreground"
						>
							→
						</li>
						<li className="text-[var(--ds-text-danger)]">
							API не ответил корректно
						</li>
					</ol>
				)}
				<div className="status-error-actions mt-8 flex flex-wrap items-center gap-3">
					<ActionButton
						variant="primary"
						className="app-retry-button"
						disabled={retrying}
						onClick={retry}
					>
						<RefreshCw aria-hidden="true" className="h-4 w-4" />{" "}
						{retrying
							? "Проверяем соединение…"
							: "Повторить попытку"}
					</ActionButton>
					<Link to="/" className="ds-btn ds-btn-default">
						<Home aria-hidden="true" className="h-4 w-4" /> На
						главную
					</Link>
				</div>
				<p
					role="status"
					className="mt-4 min-h-6 text-sm text-muted-foreground"
				>
					{retryFailed
						? "Соединение пока не восстановлено. Попробуйте позже."
						: retrying
							? "Повторно запрашиваем данные сервера."
							: ""}
				</p>
			</section>
		</div>
	);
}