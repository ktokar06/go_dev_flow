import { useCallback, useEffect, useState } from "react";
import { apiFetch, API_PREFIX } from "api/client";

export function useMe(path) {
	const [items, setItems] = useState([]);
	const [meta, setMeta] = useState({});
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);

	const reload = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const data = await apiFetch(`${API_PREFIX}/me/${path}`);
			setItems(data?.items ?? []);
			setMeta(data ?? {});
		} catch (reason) {
			setError(reason);
		} finally {
			setLoading(false);
		}
	}, [path]);

	useEffect(() => {
		reload();
	}, [reload]);

	return { items, meta, loading, error, reload, retry: reload };
}
