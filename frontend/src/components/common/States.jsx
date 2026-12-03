import { RefreshCw } from "components/ui/icons";
import { cn } from "lib/utils";

export function Skeleton({ className, ...props }) {
	return (
		<span
			aria-hidden="true"
			className={cn("gdf-skeleton block", className)}
			{...props}
		/>
	);
}

export function LoadingState({
	rows = 3,
	label = "Загружаем данные…",
	className,
}) {
	return (
		<div
			role="status"
			aria-live="polite"
			className={cn("space-y-3 py-1", className)}
		>
			<span className="sr-only">{label}</span>
			{Array.from({ length: rows }, (_, index) => (
				<div key={index} className="flex items-center gap-3">
					<Skeleton className="h-8 w-8 shrink-0 rounded-full" />
					<div className="min-w-0 flex-1 space-y-1.5">
						<Skeleton
							className="h-3"
							style={{ width: `${72 - index * 12}%` }}
						/>
						<Skeleton className="h-2.5 w-1/3" />
					</div>
				</div>
			))}
		</div>
	);
}

export function ErrorState({
	title = "Не удалось загрузить данные",
	error,
	onRetry,
	className,
}) {
	const detail = error?.status
		? `Сервер ответил ошибкой ${error.status}.`
		: "Проверьте соединение с API и попробуйте ещё раз.";
	return (
		<div
			role="alert"
			className={cn(
				"flex flex-wrap items-start justify-between gap-3 py-2",
				className,
			)}
		>
			<div className="min-w-0">
				<p className="gdf-error-text text-[13px] font-medium">
					{title}
				</p>
				<p className="mt-1 text-sm text-muted-foreground">{detail}</p>
			</div>
			{onRetry && (
				<button
					type="button"
					onClick={onRetry}
					className="inline-flex min-h-11 items-center gap-2 text-sm font-medium"
				>
					<RefreshCw className="h-3.5 w-3.5" /> Повторить
				</button>
			)}
		</div>
	);
}

export function Spinner({ className }) {
	return <span aria-hidden="true" className={cn("gdf-spinner", className)} />;
}

export function DevelopmentOverlay({ children, icon: Icon, description }) {
	return (
		<div className="relative isolate min-h-80">
			<div
				inert
				aria-hidden="true"
				className="pointer-events-none select-none opacity-30 blur-[2px]"
			>
				{children}
			</div>
			<div
				className="absolute inset-0 z-10 flex items-start justify-center px-4 pt-24 sm:pt-36"
				role="status"
			>
				<div className="panel w-full max-w-md space-y-3 p-6 text-center shadow-sm">
					{Icon && (
						<Icon
							aria-hidden="true"
							className="mx-auto h-6 w-6 text-muted-foreground"
						/>
					)}
					<p className="text-xl font-semibold">
						Данный функционал в разработке
					</p>
					{description && (
						<p className="text-sm text-muted-foreground">
							{description}
						</p>
					)}
				</div>
			</div>
		</div>
	);
}

export function DataBoundary({
	loading,
	error,
	onRetry,
	empty,
	emptyState,
	rows,
	errorTitle,
	children,
}) {
	if (loading) return <LoadingState rows={rows} />;
	if (error)
		return (
			<ErrorState error={error} onRetry={onRetry} title={errorTitle} />
		);
	if (empty) return emptyState;
	return children;
}