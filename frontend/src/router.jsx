import { Route as root } from "routes/__root";
import { DefaultCatchBoundary, NotFound } from "components/StatusError";

const pages = require.context("./routes", true, /\.jsx$/);
const modules = pages.keys().map(pages);

export function getRouter() {
	const routes = [
		...new Map(
			modules
				.map((module) => module.Route)
				.filter((route) => route && route !== root)
				.map((route) => [route.id, route]),
		).values(),
	];
	for (const route of routes) {
		route.path =
			route.id
				.replace(/^\/_authed/, "")
				.replace(/_\//g, "/")
				.replace(/\/$/, "") || "/";
		route.parents = routes
			.filter(
				(parent) =>
					parent !== route &&
					parent.id !== "/" &&
					route.id.startsWith(`${parent.id.replace(/\/$/, "")}/`) &&
					!parent.id.endsWith("/"),
			)
			.sort((a, b) => a.id.length - b.id.length);
	}
	return {
		root,
		routes: routes.filter((route) => route.id !== "/_authed"),
		errorComponent: DefaultCatchBoundary,
		notFoundComponent: NotFound,
	};
}
