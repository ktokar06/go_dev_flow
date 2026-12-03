import { useEffect, useState } from "react";
import { apiFetch } from "api/client";
import { useAuth } from "lib/AuthContext";

export function useFeatureAvailability(key) {
	const { user } = useAuth();
	const [state, setState] = useState({
		loading: true,
		available: false,
		reason: "Проверяем доступность…",
	});

	useEffect(() => {
		const controller = new AbortController();
		setState({
			loading: true,
			available: false,
			reason: "Проверяем доступность…",
		});
		apiFetch("/api/features", { signal: controller.signal })
			.then((result) => {
				if (controller.signal.aborted) return;
				setState({
					loading: false,
					available: result[key]?.available === true,
					reason: result[key]?.reason || "Функция пока недоступна",
				});
			})
			.catch((reason) => {
				if (!controller.signal.aborted)
					setState({
						loading: false,
						available: false,
						reason:
							reason.message ||
							"Не удалось проверить доступность",
					});
			});
		return () => controller.abort();
	}, [key, user?.workspace?.id]);

	return state;
}