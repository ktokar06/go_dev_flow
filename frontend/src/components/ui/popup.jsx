import {
	Children,
	cloneElement,
	forwardRef,
	createContext,
	useContext,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";

const Slot = forwardRef(function Slot({ children, ...props }, ref) {
	const child = Children.only(children);
	const merged = { ...props, ...child.props };
	for (const key of Object.keys(props)) {
		if (/^on[A-Z]/.test(key) && child.props[key])
			merged[key] = (event) => {
				child.props[key](event);
				if (!event.defaultPrevented) props[key]?.(event);
			};
	}
	merged.className = [props.className, child.props.className]
		.filter(Boolean)
		.join(" ");
	merged.style = { ...props.style, ...child.props.style };
	merged.ref = (node) => {
		for (const target of [ref, child.props.ref]) {
			if (typeof target === "function") target(node);
			else if (target) target.current = node;
		}
	};
	return cloneElement(child, merged);
});

const PopupContext = createContext(null);
const RadioContext = createContext(null);
const CheckedContext = createContext(false);

export function Root({ children, open, defaultOpen = false, onOpenChange }) {
	const [local, setLocal] = useState(defaultOpen);
	const anchor = useRef(null);
	const id = useId();
	const change = (value, restore = false) => {
		setLocal(value);
		onOpenChange?.(value);
		if (!value && restore) anchor.current?.focus();
	};
	return (
		<PopupContext.Provider
			value={{ open: open ?? local, change, anchor, id }}
		>
			{children}
		</PopupContext.Provider>
	);
}

export function Trigger({ asChild, children, onClick, onKeyDown, ...props }) {
	const popup = useContext(PopupContext);
	const Tag = asChild ? Slot : "button";
	return (
		<Tag
			{...props}
			ref={popup.anchor}
			type="button"
			aria-haspopup="true"
			aria-expanded={popup.open}
			aria-controls={popup.open ? popup.id : undefined}
			data-state={popup.open ? "open" : "closed"}
			onClick={(event) => {
				onClick?.(event);
				if (!event.defaultPrevented) popup.change(!popup.open);
			}}
			onKeyDown={(event) => {
				onKeyDown?.(event);
				if (["ArrowDown", "ArrowUp"].includes(event.key)) {
					event.preventDefault();
					popup.change(true);
				}
			}}
		>
			{children}
		</Tag>
	);
}

export function Portal({ children }) {
	return children;
}

export function Content({
	children,
	align = "start",
	sideOffset = 6,
	collisionPadding = 8,
	className = "",
	role = "menu",
	onCloseAutoFocus,
	...props
}) {
	const popup = useContext(PopupContext);
	const ref = useRef(null);
	const callbacks = useRef({ popup, onCloseAutoFocus });
	callbacks.current = { popup, onCloseAutoFocus };
	useLayoutEffect(() => {
		if (!popup.open || !ref.current) return;
		const element = ref.current;
		element.showPopover();
		const position = () => {
			const anchor = popup.anchor.current?.getBoundingClientRect();
			if (!anchor) return;
			const width = element.getBoundingClientRect().width;
			const height = element.getBoundingClientRect().height;
			const left = Math.max(
				collisionPadding,
				Math.min(
					align === "end" ? anchor.right - width : anchor.left,
					window.innerWidth - width - collisionPadding,
				),
			);
			const below =
				window.innerHeight -
				anchor.bottom -
				sideOffset -
				collisionPadding;
			const top =
				below >= height || below >= anchor.top
					? anchor.bottom + sideOffset
					: Math.max(
							collisionPadding,
							anchor.top - height - sideOffset,
						);
			element.style.left = `${left}px`;
			element.style.top = `${top}px`;
			element.style.maxHeight = `${Math.max(80, window.innerHeight - top - collisionPadding)}px`;
		};
		position();
		(
			element.querySelector(
				"[autofocus], input:not([disabled]), [role^=menuitem]:not([disabled]), button:not([disabled]), a[href]",
			) || element
		).focus();
		window.addEventListener("resize", position);
		window.addEventListener("scroll", position, true);
		const outside = (event) => {
			if (
				!element.contains(event.target) &&
				!popup.anchor.current?.contains(event.target)
			)
				callbacks.current.popup.change(false);
		};
		document.addEventListener("pointerdown", outside);
		return () => {
			element.hidePopover();
			window.removeEventListener("resize", position);
			window.removeEventListener("scroll", position, true);
			document.removeEventListener("pointerdown", outside);
		};
	}, [popup.open, popup.anchor, align, sideOffset, collisionPadding]);
	if (!popup.open) return null;
	return createPortal(
		<div
			{...props}
			id={popup.id}
			ref={ref}
			popover="manual"
			tabIndex={-1}
			role={role}
			data-state="open"
			className={`app-popup ${className}`}
			onKeyDown={(event) => {
				if (event.key === "Escape") {
					event.preventDefault();
					event.stopPropagation();
					popup.change(false, true);
					return;
				}
				if (event.key === "Tab" && role === "menu") {
					const nodes = [
						...document.querySelectorAll(
							'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
						),
					].filter(
						(node) =>
							node.getClientRects().length &&
							!ref.current.contains(node),
					);
					const index = nodes.indexOf(popup.anchor.current);
					popup.change(false);
					event.preventDefault();
					nodes[index + (event.shiftKey ? -1 : 1)]?.focus();
					return;
				}
				if (
					role !== "menu" ||
					/INPUT|TEXTAREA/.test(event.target.tagName)
				)
					return;
				const items = [
					...ref.current.querySelectorAll(
						'[role^="menuitem"]:not([disabled])',
					),
				];
				const index = items.indexOf(document.activeElement);
				let next;
				if (event.key === "ArrowDown")
					next = (index + 1) % items.length;
				if (event.key === "ArrowUp")
					next = (index - 1 + items.length) % items.length;
				if (event.key === "Home") next = 0;
				if (event.key === "End") next = items.length - 1;
				if (event.key.length === 1 && event.key !== " ")
					next = items.findIndex(
						(item, i) =>
							i > index &&
							item.textContent
								.trim()
								.toLocaleLowerCase()
								.startsWith(event.key.toLocaleLowerCase()),
					);
				if (next !== undefined && next >= 0) {
					event.preventDefault();
					items[next]?.focus();
				}
			}}
		>
			{children}
		</div>,
		popup.anchor.current?.closest("dialog") || document.body,
	);
}

export function Item({ asChild, children, onSelect, onClick, ...props }) {
	const popup = useContext(PopupContext);
	const Tag = asChild ? Slot : "button";
	return (
		<Tag
			type="button"
			role="menuitem"
			tabIndex={-1}
			{...props}
			onClick={(event) => {
				onClick?.(event);
				const selection = new Event("select", { cancelable: true });
				onSelect?.(selection);
				if (!selection.defaultPrevented) popup.change(false, true);
			}}
		>
			{children}
		</Tag>
	);
}

export function RadioGroup({ value, onValueChange, children }) {
	return (
		<RadioContext.Provider value={{ value, onValueChange }}>
			{children}
		</RadioContext.Provider>
	);
}

export function RadioItem({ value, children, ...props }) {
	const group = useContext(RadioContext);
	const checked = group.value === value;
	return (
		<CheckedContext.Provider value={checked}>
			<Item
				{...props}
				role="menuitemradio"
				aria-checked={checked}
				onSelect={() => group.onValueChange(value)}
			>
				{children}
			</Item>
		</CheckedContext.Provider>
	);
}

export function CheckboxItem({
	checked,
	onCheckedChange,
	onSelect,
	children,
	...props
}) {
	return (
		<CheckedContext.Provider value={checked}>
			<Item
				{...props}
				role="menuitemcheckbox"
				aria-checked={checked}
				onSelect={(event) => {
					onCheckedChange?.(!checked);
					onSelect?.(event);
				}}
			>
				{children}
			</Item>
		</CheckedContext.Provider>
	);
}

export function ItemIndicator({ children }) {
	return useContext(CheckedContext) ? children : null;
}

export function Separator(props) {
	return <div role="separator" {...props} />;
}

export function Label(props) {
	return <div {...props} />;
}

export function Close({ asChild, children, ...props }) {
	const popup = useContext(PopupContext);
	const Tag = asChild ? Slot : "button";
	return (
		<Tag {...props} onClick={() => popup.change(false, true)}>
			{children}
		</Tag>
	);
}