import {
	Component,
	createContext,
	forwardRef,
	useContext,
	useEffect,
	useMemo,
	useState,
	useSyncExternalStore,
} from "react";

const LocationContext = createContext(null);
const OutletContext = createContext(null);
const listeners = new Set();
const positions = new Map();
let current = readLocation();

function readLocation() {
	return {
		pathname: window.location.pathname,
		search: Object.fromEntries(new URLSearchParams(window.location.search)),
		href:
			window.location.pathname +
			window.location.search +
			window.location.hash,
	};
}

function notify() {
	current = readLocation();
	listeners.forEach((listener) => listener());
}

window.addEventListener("popstate", () => {
	notify();
	requestAnimationFrame(() => {
		const target = window.location.hash
			? document.getElementById(
					decodeURIComponent(window.location.hash.slice(1)),
				)
			: null;
		if (target) target.scrollIntoView();
		else
			window.scrollTo(
				0,
				positions.get(window.history.state?.gdfKey) || 0,
			);
	});
});

function subscribe(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function hrefFor({ to, params, search, hash } = {}) {
	let path = to || current.pathname;
	path = path.replace(/\$([\w]+)/g, (_, key) =>
		encodeURIComponent(params?.[key] ?? ""),
	);
	const url = new URL(path, window.location.origin);
	if (
		url.origin !== window.location.origin ||
		!["http:", "https:"].includes(url.protocol)
	)
		return "/";
	if (search !== undefined) {
		const values =
			typeof search === "function"
				? search(current.search)
				: search === true
					? current.search
					: search;
		url.search = "";
		Object.entries(values || {}).forEach(([key, value]) => {
			if (value !== undefined && value !== null)
				url.searchParams.set(key, String(value));
		});
	}
	if (hash !== undefined) url.hash = hash;
	return url.pathname + url.search + url.hash;
}

async function navigate(options) {
	const href = hrefFor(options);
	positions.set(window.history.state?.gdfKey, window.scrollY);
	window.history[options?.replace ? "replaceState" : "pushState"](
		{ ...window.history.state, gdfKey: crypto.randomUUID() },
		"",
		href,
	);
	const changedPath =
		current.pathname !== new URL(href, window.location.origin).pathname;
	notify();
	requestAnimationFrame(() => {
		if (window.location.hash)
			document
				.getElementById(
					decodeURIComponent(window.location.hash.slice(1)),
				)
				?.scrollIntoView();
		else if (changedPath && options?.resetScroll !== false)
			window.scrollTo(0, 0);
	});
}

export function useNavigate() {
	return navigate;
}

export function useRouterState({ select } = {}) {
	const context = useContext(LocationContext);
	const state = { location: context.location };
	return select ? select(state) : state;
}

export function useSearch() {
	return useContext(LocationContext).location.search;
}

export function useRouter() {
	return useContext(LocationContext).router;
}

export function Outlet() {
	return useContext(OutletContext);
}

export function Navigate(options) {
	const href = hrefFor(options);
	useEffect(() => {
		void navigate({ to: href, replace: true });
	}, [href]);
	return null;
}

export const Link = forwardRef(function Link(
	{
		to,
		params,
		search,
		hash,
		replace,
		resetScroll,
		children,
		onClick,
		activeOptions: _activeOptions,
		activeProps: _activeProps,
		...props
	},
	ref,
) {
	const href = hrefFor({ to, params, search, hash });
	return (
		<a
			{...props}
			href={href}
			ref={ref}
			onClick={(event) => {
				onClick?.(event);
				if (
					event.defaultPrevented ||
					event.button !== 0 ||
					event.metaKey ||
					event.ctrlKey ||
					event.shiftKey ||
					event.altKey ||
					props.target === "_blank" ||
					props.download !== undefined
				)
					return;
				event.preventDefault();
				void navigate({ to: href, replace, resetScroll });
			}}
		>
			{children}
		</a>
	);
});

export function defineRoute(id) {
	return (options) => ({
		id,
		...options,
		useParams: function useParams() {
			return useContext(LocationContext).params;
		},
		useSearch,
		useNavigate,
	});
}

function matchRoute(routes, pathname) {
	const parts = pathname.split("/").filter(Boolean);
	return routes
		.map((route) => {
			const expected = route.path.split("/").filter(Boolean);
			if (expected.length !== parts.length) return null;
			const params = {};
			let score = 0;
			for (let index = 0; index < expected.length; index++) {
				if (expected[index].startsWith("$")) {
					try {
						params[expected[index].slice(1)] = decodeURIComponent(
							parts[index],
						);
					} catch {
						return null;
					}
				} else if (expected[index] !== parts[index]) return null;
				else score += 1;
			}
			return {
				route,
				params,
				score: score * 100 + (route.id.endsWith("/") ? 1 : 0),
			};
		})
		.filter(Boolean)
		.sort((a, b) => b.score - a.score)[0];
}

class RouteBoundary extends Component {
	state = { error: null };
	componentDidUpdate(previous) {
		if (previous.resetKey !== this.props.resetKey && this.state.error)
			this.setState({ error: null });
	}
	static getDerivedStateFromError(error) {
		return { error };
	}
	render() {
		if (this.state.error) {
			const ErrorView = this.props.errorComponent;
			return <ErrorView error={this.state.error} />;
		}
		return this.props.children;
	}
}

export function RouterProvider({ router }) {
	const location = useSyncExternalStore(subscribe, () => current);
	const [revision, setRevision] = useState(0);
	const match = useMemo(
		() => matchRoute(router.routes, location.pathname),
		[router, location.pathname],
	);
	const chain = useMemo(
		() => (match ? [...match.route.parents, match.route] : []),
		[match],
	);
	let search = location.search;
	for (const route of chain)
		if (route.validateSearch)
			search = { ...search, ...route.validateSearch(search) };
	const context = {
		location: { ...location, search },
		params: match?.params || {},
		router: { invalidate: async () => setRevision((value) => value + 1) },
	};
	useEffect(() => {
		const metadata = chain.flatMap((route) => route.head?.()?.meta || []);
		const titles = metadata.filter((meta) => meta.title);
		document.title =
			titles.at(-1)?.title || "GoDevFlow - управление разработкой";
		const inserted = metadata
			.filter((meta) => meta.name && meta.content)
			.map((meta) => {
				const element = document.createElement("meta");
				element.name = meta.name;
				element.content = meta.content;
				document.head.append(element);
				return element;
			});
		return () => inserted.forEach((element) => element.remove());
	}, [chain]);
	let view = match ? null : <router.notFoundComponent />;
	for (const route of [...chain].reverse()) {
		const Page = route.component;
		view = (
			<OutletContext.Provider key={route.id} value={view}>
				<Page />
			</OutletContext.Provider>
		);
	}
	const Root = router.root.component;
	return (
		<LocationContext.Provider value={context}>
			<RouteBoundary
				resetKey={`${location.pathname}:${revision}`}
				errorComponent={router.errorComponent}
			>
				<OutletContext.Provider value={view}>
					<Root />
				</OutletContext.Provider>
			</RouteBoundary>
		</LocationContext.Provider>
	);
}