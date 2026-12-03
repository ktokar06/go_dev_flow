import { useEffect, useRef } from "react";

export function useNotificationSound(items, prefs, loading) {
	const seen = useRef(null);
	const audio = useRef(null);
	useEffect(() => {
		const unlock = () => {
			const Audio = window.AudioContext || window.webkitAudioContext;
			if (!Audio) return;
			try {
				audio.current ??= new Audio();
				void audio.current.resume().catch(() => undefined);
			} catch {
				return;
			}
		};
		window.addEventListener("pointerdown", unlock);
		window.addEventListener("keydown", unlock);
		return () => {
			window.removeEventListener("pointerdown", unlock);
			window.removeEventListener("keydown", unlock);
			void audio.current?.close().catch(() => undefined);
			audio.current = null;
		};
	}, []);
	useEffect(() => {
		if (loading) return;
		const fresh =
			seen.current &&
			items.some(
				(item) =>
					!item.read &&
					!seen.current.has(item.id) &&
					(prefs[item.type] || prefs.other)?.sound,
			);
		seen.current = new Set(items.map((item) => item.id));
		const context = audio.current;
		if (!fresh || context?.state !== "running") return;
		const oscillator = context.createOscillator();
		const gain = context.createGain();
		oscillator.frequency.value = 660;
		gain.gain.setValueAtTime(0.08, context.currentTime);
		gain.gain.exponentialRampToValueAtTime(
			0.001,
			context.currentTime + 0.18,
		);
		oscillator.connect(gain);
		gain.connect(context.destination);
		oscillator.onended = () => {
			oscillator.disconnect();
			gain.disconnect();
		};
		oscillator.start();
		oscillator.stop(context.currentTime + 0.2);
	}, [items, prefs, loading]);
}