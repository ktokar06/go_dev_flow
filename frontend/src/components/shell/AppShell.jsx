import { useEffect, useRef, useState } from "react";
import { useRouterState } from "lib/navigation";
import { Dialog, DialogContent, DialogTitle } from "components/ui/dialog";
import Sidebar from "components/shell/Sidebar";
import Topbar from "components/shell/Topbar";
import { X } from "components/ui/icons";

const COLLAPSE_KEY = "godevflow-sidebar-collapsed";

export default function AppShell({ children }) {
	const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
	const [compact, setCompact] = useState(
		() => window.matchMedia("(max-width: 1023px)").matches,
	);
	const [navigationOpen, setNavigationOpen] = useState(false);
	const headerRef = useRef(null);
	const path = useRouterState({ select: (state) => state.location.pathname });
	useEffect(() => setNavigationOpen(false), [path]);
	useEffect(() => {
		const media = window.matchMedia("(max-width: 1023px)");
		const sync = () => {
			setCompact(media.matches);
			setNavigationOpen(false);
		};
		media.addEventListener("change", sync);
		let frame;
		let previousHeight;
		const observer = new ResizeObserver(() => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				const height = Math.ceil(
					headerRef.current?.getBoundingClientRect().height || 64,
				);
				if (height === previousHeight) return;
				previousHeight = height;
				document.documentElement.style.setProperty(
					"--topbar-h",
					`${height}px`,
				);
			});
		});
		observer.observe(headerRef.current);
		return () => {
			media.removeEventListener("change", sync);
			observer.disconnect();
			cancelAnimationFrame(frame);
			document.documentElement.style.removeProperty("--topbar-h");
		};
	}, []);

	useEffect(
		() =>
			setSidebarCollapsed(
				window.localStorage.getItem(COLLAPSE_KEY) === "true",
			),
		[],
	);
	useEffect(() => {
		const html = document.documentElement;
		html.classList.add("jira");
		html.dataset.inputMode = "pointer";
		const pointer = () => {
			html.dataset.inputMode = "pointer";
		};
		const keyboard = (event) => {
			if (typeof event.key !== "string") return;
			if (event.key === "Tab" || event.key.startsWith("Arrow"))
				html.dataset.inputMode = "keyboard";
		};
		document.addEventListener("pointerdown", pointer, true);
		document.addEventListener("keydown", keyboard, true);
		html.classList.remove("jira-dark");
		return () => {
			html.classList.remove("jira", "jira-dark");
			document.removeEventListener("pointerdown", pointer, true);
			document.removeEventListener("keydown", keyboard, true);
			delete html.dataset.inputMode;
		};
	}, []);

	const toggleSidebar = () => {
		if (compact) {
			setNavigationOpen((value) => !value);
			return;
		}
		setSidebarCollapsed((value) => {
			window.localStorage.setItem(COLLAPSE_KEY, String(!value));
			return !value;
		});
	};

	return (
		<div className="ds-app min-h-screen">
			<a
				href="#main-content"
				className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-[100] focus:bg-background focus:p-3"
			>
				К содержимому
			</a>
			<div ref={headerRef} className="app-header-wrap">
				<Topbar
					onToggleSidebar={toggleSidebar}
					sidebarCollapsed={
						compact ? !navigationOpen : sidebarCollapsed
					}
					sidebarId="app-sidebar"
				/>
			</div>
			{compact && (
				<Dialog open={navigationOpen} onOpenChange={setNavigationOpen}>
					<DialogContent className="app-navigation-drawer" hideClose>
						<header className="flex items-center gap-2 px-3">
							<button
								type="button"
								className="grid h-11 w-11 shrink-0 place-items-center"
								aria-label="Закрыть навигацию"
								onClick={() => setNavigationOpen(false)}
							>
								<X className="h-4 w-4" />
							</button>
							<DialogTitle className="text-sm font-semibold">
								Навигация
							</DialogTitle>
						</header>
						<div id="app-sidebar" className="min-h-0">
							<Sidebar />
						</div>
					</DialogContent>
				</Dialog>
			)}
			<div className="flex">
				{!compact && !sidebarCollapsed && (
					<aside
						id="app-sidebar"
						aria-label="Основная навигация"
						className="ds-sidebar sticky top-12 flex h-[calc(100dvh-48px)] w-[var(--sidebar-w)] shrink-0"
					>
						<Sidebar />
					</aside>
				)}
				<main
					id="main-content"
					tabIndex={-1}
					className="ds-main min-w-0 flex-1 px-4 pb-16 pt-5 outline-none sm:px-6 lg:px-10 lg:pt-6"
				>
					<div className="mx-auto w-full max-w-[1440px]">
						{children}
					</div>
				</main>
			</div>
		</div>
	);
}