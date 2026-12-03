import { useCallback, useEffect, useRef, useState } from "react";
import { entities } from "api/client";
import { asItems } from "lib/format";

export function useCollection(
	entityName,
	{
		sort = "-created_date",
		limit = 300,
		filter,
		filterKey,
		id,
		enabled = true,
		refreshInterval = 0,
	} = {},
) {
	const [items, setItems] = useState([]);
	const [loading, setLoading] = useState(enabled);
	const [error, setError] = useState(null);
	const key = filterKey ?? JSON.stringify(filter ?? null);
	const filterRef = useRef(filter);
	filterRef.current = filter;
	const generation = useRef(0);
	const controller = useRef(null);

	const reload = useCallback(async () => {
		const request = ++generation.current;
		controller.current?.abort();
		if (!enabled) {
			setItems([]);
			setError(null);
			setLoading(false);
			return;
		}
		const next = new AbortController();
		controller.current = next;
		const entity = entities[entityName];
		try {
			const res = id
				? await entity.get(id, { signal: next.signal })
				: filterRef.current
					? await entity.filter(filterRef.current, {
							sort,
							limit,
							signal: next.signal,
						})
					: await entity.list(sort, limit, { signal: next.signal });
			if (request === generation.current) {
				setItems(id ? (res ? [res] : []) : asItems(res));
				setError(null);
			}
		} catch (err) {
			if (request !== generation.current || next.signal.aborted) return;
			setError(err);
			throw err;
		} finally {
			if (request === generation.current) setLoading(false);
		}
	}, [entityName, sort, limit, id, enabled]);

	const retry = useCallback(async () => {
		setLoading(true);
		await reload().catch(() => undefined);
	}, [reload]);

	useEffect(() => {
		const requestGeneration = generation;
		setItems([]);
		setError(null);
		void retry();
		const refresh = () => {
			if (!document.hidden) void reload().catch(() => undefined);
		};
		const interval =
			enabled && refreshInterval
				? window.setInterval(refresh, refreshInterval)
				: null;
		if (refreshInterval) window.addEventListener("focus", refresh);
		return () => {
			requestGeneration.current++;
			controller.current?.abort();
			if (interval) window.clearInterval(interval);
			window.removeEventListener("focus", refresh);
		};
	}, [reload, retry, enabled, refreshInterval, key]);

	return { items, loading, error, reload, retry, setItems };
}