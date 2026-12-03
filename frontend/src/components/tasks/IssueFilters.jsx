import * as Menu from "components/ui/popup";
import {
	Check,
	ChevronDown,
	Layers,
	ListFilter,
	Search,
	Users,
} from "components/ui/icons";
import { Avatar } from "components/workitem/IssueBits";
import { cn } from "lib/utils";

export function BoardSearch({ value, onChange }) {
	return (
		<label className="jira-filter-btn w-[200px] font-normal">
			<Search
				aria-hidden="true"
				className="h-4 w-4 shrink-0 text-muted-foreground"
			/>
			<span className="sr-only">Поиск задач</span>
			<input
				value={value}
				onChange={(event) => onChange(event.target.value)}
				placeholder="Поиск задач"
				className="gdf-bare h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] outline-none"
			/>
		</label>
	);
}

export function AssigneeFacepile({ members, value, onChange }) {
	return (
		<div
			role="group"
			aria-label="Фильтр по исполнителю"
			className="flex items-center pl-1.5"
		>
			{members.slice(0, 6).map((member) => {
				const active = value.includes(member.name);
				return (
					<button
						key={member.id}
						type="button"
						aria-pressed={active}
						title={member.name}
						onClick={() =>
							onChange(
								active
									? value.filter(
											(name) => name !== member.name,
										)
									: [...value, member.name],
							)
						}
						className={cn(
							"-ml-1.5 rounded-full p-[2px] transition-transform hover:z-10 hover:-translate-y-0.5",
							active ? "bg-[var(--info)]" : "bg-background",
						)}
					>
						<Avatar name={member.name} size={30} />
						<span className="sr-only">{member.name}</span>
					</button>
				);
			})}
		</div>
	);
}

export function FilterDropdown({ groups, value, onChange }) {
	const count = Object.values(value).reduce(
		(sum, list) => sum + (list?.length || 0),
		0,
	);
	const toggle = (groupId, optionValue) => {
		const current = value[groupId] || [];
		onChange({
			...value,
			[groupId]: current.includes(optionValue)
				? current.filter((v) => v !== optionValue)
				: [...current, optionValue],
		});
	};
	return (
		<Menu.Root>
			<Menu.Trigger asChild>
				<button
					type="button"
					className="jira-filter-btn"
					data-active={count > 0 || undefined}
				>
					<ListFilter className="h-4 w-4" /> Фильтр
					{count > 0 && <span className="num">· {count}</span>}
				</button>
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content
					align="start"
					sideOffset={6}
					className="z-50 max-h-[420px] w-64 overflow-y-auto p-1.5 text-foreground outline-none"
				>
					{groups.map((group, index) => (
						<div key={group.id}>
							{index > 0 && (
								<Menu.Separator className="mx-3 my-1 h-px bg-foreground/10" />
							)}
							<Menu.Label className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
								{group.label}
							</Menu.Label>
							{group.options.map((option) => (
								<Menu.CheckboxItem
									key={option.value}
									checked={(value[group.id] || []).includes(
										option.value,
									)}
									onCheckedChange={() =>
										toggle(group.id, option.value)
									}
									onSelect={(event) => event.preventDefault()}
									className="gdf-menu-item"
								>
									<span className="grid h-4 w-4 place-items-center rounded-[4px] border border-foreground/30">
										<Menu.ItemIndicator>
											<Check className="h-3 w-3" />
										</Menu.ItemIndicator>
									</span>
									{option.label}
								</Menu.CheckboxItem>
							))}
						</div>
					))}
					{count > 0 && (
						<>
							<Menu.Separator className="mx-3 my-1 h-px bg-foreground/10" />
							<Menu.Item
								className="gdf-menu-item"
								onSelect={() => onChange({})}
							>
								Сбросить фильтры
							</Menu.Item>
						</>
					)}
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}

export const GROUP_BY = {
	none: "Без группировки",
	status: "Статус",
	assignee: "Исполнитель",
	priority: "Приоритет",
};

export function GroupDropdown({ value, onChange }) {
	return (
		<Menu.Root>
			<Menu.Trigger asChild>
				<button
					type="button"
					className="jira-filter-btn"
					data-active={value !== "none" || undefined}
				>
					<Layers className="h-4 w-4" />{" "}
					{value === "none"
						? "Группировать"
						: `По: ${GROUP_BY[value].toLowerCase()}`}{" "}
					<ChevronDown className="h-3 w-3" />
				</button>
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content
					align="start"
					sideOffset={6}
					className="z-50 w-56 p-1.5 text-foreground outline-none"
				>
					<Menu.RadioGroup value={value} onValueChange={onChange}>
						{Object.entries(GROUP_BY).map(([key, label]) => (
							<Menu.RadioItem
								key={key}
								value={key}
								className="gdf-menu-item"
							>
								<span className="flex-1">{label}</span>
								<Menu.ItemIndicator>
									<Check className="h-3.5 w-3.5" />
								</Menu.ItemIndicator>
							</Menu.RadioItem>
						))}
					</Menu.RadioGroup>
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}

export function TeamPicker({ team, teams, myTeam, onChange }) {
	if (myTeam && teams.length <= 1)
		return (
			<span className="jira-filter-btn" data-active="true">
				<Users className="h-4 w-4" /> Команда: {myTeam}
			</span>
		);
	const label = team === "all" ? "Все команды" : `Команда: ${team}`;
	return (
		<Menu.Root>
			<Menu.Trigger asChild>
				<button
					type="button"
					className="jira-filter-btn"
					data-active={team !== "all" || undefined}
				>
					<Users className="h-4 w-4" /> {label}{" "}
					<ChevronDown className="h-3 w-3" />
				</button>
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content
					align="start"
					sideOffset={6}
					className="z-50 w-60 py-1 text-foreground outline-none"
				>
					<Menu.RadioGroup value={team} onValueChange={onChange}>
						{["all", ...teams].map((key) => (
							<Menu.RadioItem
								key={key}
								value={key}
								className="gdf-menu-item"
							>
								<span className="flex-1">
									{key === "all" ? "Все команды" : key}
									{key === myTeam ? " · моя" : ""}
								</span>
								<Menu.ItemIndicator>
									<Check className="h-3.5 w-3.5" />
								</Menu.ItemIndicator>
							</Menu.RadioItem>
						))}
					</Menu.RadioGroup>
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}