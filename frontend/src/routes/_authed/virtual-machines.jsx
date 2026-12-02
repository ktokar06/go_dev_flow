import { defineRoute as createFileRoute } from "lib/navigation";
import PageHeader from "components/common/PageHeader";
import VirtualMachines from "components/directions/VirtualMachines";

export const Route = createFileRoute("/_authed/virtual-machines")({
	head: () => ({ meta: [{ title: "VM — GoDevFlow" }] }),
	component: () => (
		<div className="space-y-4">
			<PageHeader
				eyebrow="DevOps"
				title="Виртуальные машины"
				description="SSH-подключения, настройки и команды управления."
			/>
			<VirtualMachines />
		</div>
	),
});
