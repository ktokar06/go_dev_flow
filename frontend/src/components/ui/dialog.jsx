import {
	createContext,
	forwardRef,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "lib/utils";

const DialogContext = createContext(null);

export function Dialog({ open, defaultOpen = false, onOpenChange, children }) {
	const [localOpen, setLocalOpen] = useState(defaultOpen);
	const id = useId();
	const change = (value) => {
		setLocalOpen(value);
		onOpenChange?.(value);
	};
	return (
		<DialogContext.Provider value={{ open: open ?? localOpen, change, id }}>
			{children}
		</DialogContext.Provider>
	);
}

export const DialogContent = forwardRef(function DialogContent(
	{
		className,
		children,
		onOpenAutoFocus,
		onCloseAutoFocus,
		onEscapeKeyDown,
		onPointerDownOutside,
		hideClose = false,
		...props
	},
	forwardedRef,
) {
	const { open, change, id } = useContext(DialogContext);
	const ref = useRef(null);
	const callbacks = useRef({
		change,
		onOpenAutoFocus,
		onCloseAutoFocus,
		onEscapeKeyDown,
	});
	callbacks.current = {
		change,
		onOpenAutoFocus,
		onCloseAutoFocus,
		onEscapeKeyDown,
	};
	useEffect(() => {
		const dialog = ref.current;
		if (!open || !dialog) return;
		const previous = document.activeElement;
		const overflow = document.body.style.overflow;
		dialog.showModal();
		document.body.style.overflow = "hidden";
		const event = new Event("openAutoFocus", { cancelable: true });
		callbacks.current.onOpenAutoFocus?.(event);
		if (!event.defaultPrevented)
			(
				dialog.querySelector(
					"[autofocus], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href]",
				) || dialog
			).focus();
		return () => {
			dialog.close();
			document.body.style.overflow = overflow;
			const event = new Event("closeAutoFocus", { cancelable: true });
			callbacks.current.onCloseAutoFocus?.(event);
			if (!event.defaultPrevented && previous?.isConnected)
				previous.focus();
		};
	}, [open]);
	if (!open) return null;
	return createPortal(
		<dialog
			{...props}
			ref={(node) => {
				ref.current = node;
				if (typeof forwardedRef === "function") forwardedRef(node);
				else if (forwardedRef) forwardedRef.current = node;
			}}
			className={cn(
				"app-dialog grid gap-4 border bg-background p-6 text-foreground shadow-lg sm:rounded-lg",
				className,
			)}
			aria-labelledby={`${id}-title`}
			aria-describedby={props["aria-describedby"] ?? `${id}-description`}
			onKeyDown={(event) => {
				props.onKeyDown?.(event);
				if (event.key !== "Escape" || event.defaultPrevented) return;
				callbacks.current.onEscapeKeyDown?.(event);
				if (event.defaultPrevented) return;
				event.preventDefault();
				event.stopPropagation();
				change(false);
			}}
			onCancel={(event) => {
				callbacks.current.onEscapeKeyDown?.(event);
				if (event.defaultPrevented) return;
				event.preventDefault();
				change(false);
			}}
			onClick={(event) => {
				if (event.target !== event.currentTarget) return;
				const rect = event.currentTarget.getBoundingClientRect();
				if (
					event.clientX >= rect.left &&
					event.clientX <= rect.right &&
					event.clientY >= rect.top &&
					event.clientY <= rect.bottom
				)
					return;
				onPointerDownOutside?.(event);
				if (!event.defaultPrevented) change(false);
			}}
		>
			{children}
			{!hideClose && (
				<button
					type="button"
					onClick={() => change(false)}
					className="app-dialog-close absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground"
					aria-label="Закрыть"
				>
					<svg
						width="16"
						height="16"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						aria-hidden="true"
					>
						<path d="m6 6 12 12M18 6 6 18" />
					</svg>
				</button>
			)}
		</dialog>,
		document.body,
	);
});

export function DialogHeader({ className, ...props }) {
	return (
		<div
			className={cn(
				"flex flex-col space-y-1.5 pr-10 text-left",
				className,
			)}
			{...props}
		/>
	);
}

export function DialogFooter({ className, ...props }) {
	return (
		<div
			className={cn(
				"flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
				className,
			)}
			{...props}
		/>
	);
}
export const DialogTitle = forwardRef(function DialogTitle(
	{ className, children, ...props },
	ref,
) {
	const { id } = useContext(DialogContext);
	return (
		<h2
			ref={ref}
			id={`${id}-title`}
			className={cn(
				"font-heading text-[22px] font-normal leading-tight tracking-tight",
				className,
			)}
			{...props}
		>
			{children}
		</h2>
	);
});
export const DialogDescription = forwardRef(function DialogDescription(
	{ className, ...props },
	ref,
) {
	const { id } = useContext(DialogContext);
	return (
		<p
			ref={ref}
			id={`${id}-description`}
			className={cn("text-sm text-muted-foreground", className)}
			{...props}
		/>
	);
});