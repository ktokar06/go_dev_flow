import { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { apiFetch, API_BASE } from "api/client";
import ActionButton from "components/common/ActionButton";

export default function SSHConsole({ vm, revision }) {
	const target = useRef(null);
	const [attempt, setAttempt] = useState(0);
	const [status, setStatus] = useState("Подключаем SSH…");
	useEffect(() => {
		let active = true;
		let socket;
		const terminal = new Terminal({
			fontSize: 14,
			cursorBlink: true,
			convertEol: false,
			theme: { background: "#111111", foreground: "#eeeeee" },
		});
		const fit = new FitAddon();
		terminal.loadAddon(fit);
		terminal.open(target.current);
		const resize = () => {
			if (!target.current?.clientWidth || !target.current?.clientHeight)
				return;
			fit.fit();
			if (socket?.readyState === WebSocket.OPEN)
				socket.send(
					JSON.stringify({
						type: "resize",
						cols: terminal.cols,
						rows: terminal.rows,
					}),
				);
		};
		resize();
		const observer = new ResizeObserver(resize);
		observer.observe(target.current);
		const input = terminal.onData((data) => {
			if (socket?.readyState === WebSocket.OPEN)
				socket.send(JSON.stringify({ type: "input", data }));
		});
		setStatus("Подключаем SSH…");
		apiFetch(`/api/virtual-machines/${vm.id}/terminal-ticket`, {
			method: "POST",
		})
			.then(({ ticket }) => {
				if (!active) return;
				const url = new URL(
					`${API_BASE}/api/virtual-machines/${vm.id}/terminal`,
					window.location.origin,
				);
				url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
				url.searchParams.set("cols", terminal.cols);
				url.searchParams.set("rows", terminal.rows);
				socket = new WebSocket(url, [
					"gdf-terminal",
					`gdf-ticket.${ticket}`,
				]);
				socket.binaryType = "arraybuffer";
				socket.onmessage = ({ data }) => {
					if (!active) return;
					if (data instanceof ArrayBuffer) {
						terminal.write(new Uint8Array(data));
						return;
					}
					const message = JSON.parse(data);
					if (message.type === "ready") {
						setStatus("SSH подключён. Терминал готов к работе.");
						resize();
					}
					if (message.type === "error") {
						setStatus(message.data);
						terminal.writeln(message.data);
					}
				};
				socket.onerror = () => {
					if (active)
						setStatus(
							"Не удалось подключиться к SSH. Проверьте настройки машины.",
						);
				};
				socket.onclose = () => {
					if (active)
						setStatus((value) =>
							value.startsWith("SSH подключён") ||
							value === "Подключаем SSH…"
								? "SSH-сеанс закрыт. Можно подключиться повторно."
								: value,
						);
				};
			})
			.catch((error) => {
				if (active) setStatus(error.message);
			});
		return () => {
			active = false;
			observer.disconnect();
			input.dispose();
			socket?.close();
			terminal.dispose();
		};
	}, [vm.id, revision, attempt]);
	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p role="status" className="text-sm">
					{status}
				</p>
				<ActionButton
					variant="ghost"
					onClick={() => setAttempt((value) => value + 1)}
				>
					Подключить SSH
				</ActionButton>
			</div>
			<div
				ref={target}
				className="h-[65vh] min-h-80 w-full overflow-hidden bg-[#111] p-2"
				aria-label={`SSH-терминал: ${vm.name}`}
			/>
		</div>
	);
}