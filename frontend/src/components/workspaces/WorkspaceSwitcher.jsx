import { useState } from "react";
import { Link } from "lib/navigation";
import { useAuth } from "lib/AuthContext";
import { workspacesApi } from "api/workspaces";
import { toast } from "lib/toast";
import * as Menu from "components/ui/popup";
import { ChevronDown, Check } from "components/ui/icons";

export default function WorkspaceSwitcher() {
	const { user } = useAuth();
	const [busy, setBusy] = useState(false);
	const change = async (id) => {
		setBusy(true);
		try {
			await workspacesApi.select(id);
		} catch (error) {
			toast.error(error.message);
			setBusy(false);
		}
	};
	return (
		<div className="flex min-w-0 items-center gap-2 px-2">
			<Menu.Root>
				<Menu.Trigger asChild>
					<button
						type="button"
						aria-label="Рабочее пространство"
						disabled={busy}
						className="workspace-switcher flex min-h-11 w-32 items-center gap-2 border-0 px-2 text-left text-xs sm:w-44"
					>
						<span className="truncate">
							{user?.workspace?.name || "Выберите пространство"}
						</span>
						<ChevronDown className="ml-auto h-4 w-4 shrink-0" />
					</button>
				</Menu.Trigger>
				<Menu.Content align="start" className="w-72">
					<Menu.RadioGroup
						value={user?.workspace?.id || ""}
						onValueChange={(id) =>
							id !== user?.workspace?.id && change(id)
						}
					>
						{user?.workspaces?.map((item) => (
							<Menu.RadioItem
								key={item.id}
								value={item.id}
								className="gdf-menu-item"
							>
								<span className="min-w-0 flex-1 truncate">
									{item.type === "personal"
										? "Личное: "
										: "Компания: "}
									{item.name}
								</span>
								<Menu.ItemIndicator>
									<Check className="h-4 w-4" />
								</Menu.ItemIndicator>
							</Menu.RadioItem>
						))}
					</Menu.RadioGroup>
				</Menu.Content>
			</Menu.Root>
			<Link
				to="/workspaces"
				className="hidden text-xs underline underline-offset-4 xl:inline"
			>
				Управление
			</Link>
		</div>
	);
}