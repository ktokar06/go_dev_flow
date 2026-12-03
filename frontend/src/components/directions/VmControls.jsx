import { useState } from "react";
import { HeartPulse, Play, RotateCcw, Square } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import { toast } from "lib/toast";
import { api } from "api/client";

const ACTIONS = [
	["start", "Запустить", "startup_command", Play],
	["stop", "Остановить", "stop_command", Square],
	["restart", "Перезапустить", "restart_command", RotateCcw],
	["health", "Проверить", "health_command", HeartPulse],
];

export default function VmControls({ vm, onChange, actions }) {
	const [busy, setBusy] = useState("");
	const run = async (action) => {
		if (busy) return;
		setBusy(action);
		try {
			const data = await api.fetch(
				`/api/virtual-machines/${vm.id}/${action}`,
				{ method: "POST" },
			);
			toast.success(`${vm.name}: ${data.output || "команда выполнена"}`);
			await onChange?.();
		} catch (error) {
			toast.error(`${vm.name}: ${error.message}`);
		} finally {
			setBusy("");
		}
	};
	return ACTIONS.filter(
		([action, , field]) =>
			(!actions || actions.includes(action)) &&
			(vm.host === "vm-qemu" || vm[field]),
	).map(([action, label, , Icon]) => (
		<ActionButton
			key={action}
			variant="outline"
			disabled={!!busy}
			onClick={() => run(action)}
		>
			<Icon aria-hidden="true" />
			{busy === action ? "Выполняется…" : label}
		</ActionButton>
	));
}