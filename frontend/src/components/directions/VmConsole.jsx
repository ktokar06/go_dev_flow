import { useEffect, useRef, useState } from "react";
import RFB from "@novnc/novnc";
import { apiFetch, API_BASE } from "api/client";

export default function VmConsole({ vm, revision }) {
	const target = useRef(null);
	const [status, setStatus] = useState("Подключаем консоль…");
	useEffect(() => {
		let active = true;
		let rfb;
		setStatus("Подключаем консоль…");
		apiFetch(`/api/virtual-machines/${vm.id}/terminal-ticket`, {
			method: "POST",
		})
			.then(({ ticket }) => {
				if (!active) return;
				const url = new URL(
					`${API_BASE}/api/virtual-machines/${vm.id}/console`,
					window.location.origin,
				);
				url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
				rfb = new RFB(target.current, url.href, {
					wsProtocols: ["binary", `gdf-ticket.${ticket}`],
				});
				rfb.scaleViewport = true;
				rfb.resizeSession = false;
				rfb.addEventListener("connect", () => {
					if (active) setStatus("");
				});
				rfb.addEventListener("disconnect", () => {
					if (active)
						setStatus(
							"Соединение закрыто. Запустите VM или нажмите «Перезагрузить экран».",
						);
				});
				rfb.addEventListener("securityfailure", () => {
					if (active)
						setStatus(
							"Не удалось авторизовать подключение к консоли.",
						);
				});
			})
			.catch((error) => {
				if (active) setStatus(error.message);
			});
		return () => {
			active = false;
			rfb?.disconnect();
		};
	}, [vm.id, vm.status, revision]);
	return (
		<div className="space-y-3">
			{status && (
				<p role="status" className="text-sm">
					{status}
				</p>
			)}
			<div
				ref={target}
				className="h-[65vh] min-h-80 w-full overflow-hidden bg-black"
				aria-label={`Консоль VM: ${vm.name}`}
			/>
		</div>
	);
}