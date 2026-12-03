import { Link } from "lib/navigation";
import * as Menu from "components/ui/popup";
import {
	Bug,
	FileText,
	ClipboardCheck as FlaskConical,
	ListChecks,
	Plus,
	Rocket,
} from "components/ui/icons";

const surface = "gdf-topbar-menu z-50 text-foreground outline-none";

export function CreateMenu({ can = () => true }) {
	return (
		<Menu.Root>
			<Menu.Trigger asChild>
				<button
					type="button"
					className="ds-btn ds-btn-primary shrink-0"
				>
					<Plus /> Создать
				</button>
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content
					align="end"
					sideOffset={6}
					collisionPadding={8}
					className={`${surface} w-[208px]`}
				>
					{can("/tasks") && (
						<Menu.Item asChild className="gdf-menu-item">
							<Link to="/tasks/new">
								<ListChecks /> Задачу
							</Link>
						</Menu.Item>
					)}
					{can("/defects") && (
						<Menu.Item asChild className="gdf-menu-item">
							<Link to="/defects/new">
								<Bug /> Баг-репорт
							</Link>
						</Menu.Item>
					)}
					{can("/testing") && (
						<Menu.Item asChild className="gdf-menu-item">
							<Link to="/testing/new">
								<FlaskConical /> Тест-кейс
							</Link>
						</Menu.Item>
					)}
					{can("/docs") && (
						<Menu.Item asChild className="gdf-menu-item">
							<Link to="/docs/new">
								<FileText /> Документ
							</Link>
						</Menu.Item>
					)}
					{can("/releases") && (
						<Menu.Item asChild className="gdf-menu-item">
							<Link to="/releases/new">
								<Rocket /> Релиз
							</Link>
						</Menu.Item>
					)}
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}

export function ProfileDropdown({ user, initials, roleName, items }) {
	return (
		<Menu.Root>
			<Menu.Trigger asChild>
				<button
					type="button"
					aria-label={`Профиль: ${user?.full_name || "пользователь"}`}
					className="gdf-icon-btn gdf-profile-trigger"
				>
					<span aria-hidden="true" className="ds-avatar">
						{initials}
					</span>
				</button>
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content
					align="end"
					sideOffset={6}
					collisionPadding={8}
					className={`${surface} gdf-profile-menu w-[272px]`}
				>
					<div className="gdf-profile-identity">
						<span aria-hidden="true" className="ds-avatar">
							{initials}
						</span>
						<div className="min-w-0">
							<p
								dir="auto"
								className="text-[14px] font-semibold [overflow-wrap:anywhere]"
							>
								{user?.full_name || "Пользователь"}
							</p>
							<p
								dir="auto"
								className="text-[12px] text-[var(--ds-text-subtle)] [overflow-wrap:anywhere]"
							>
								{user?.email}
							</p>
							{roleName && (
								<p className="text-[12px] text-[var(--ds-text-subtle)]">
									{roleName}
								</p>
							)}
						</div>
					</div>
					{items
						.filter((item) => item.id !== "logout")
						.map((item) => (
							<Menu.Item
								key={item.id}
								className="gdf-menu-item"
								onSelect={item.onSelect}
							>
								{item.icon} {item.label}
							</Menu.Item>
						))}
					<Menu.Separator className="my-1 h-px bg-[var(--ds-border)]" />
					{items
						.filter((item) => item.id === "logout")
						.map((item) => (
							<Menu.Item
								key={item.id}
								className="gdf-menu-item"
								onSelect={item.onSelect}
							>
								{item.icon} {item.label}
							</Menu.Item>
						))}
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}