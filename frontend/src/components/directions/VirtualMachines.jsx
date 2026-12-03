import { useEffect, useState } from "react";
import { Plus, Save, Monitor, Settings } from "components/ui/icons";
import { Link, useNavigate, useSearch } from "lib/navigation";
import { toast } from "lib/toast";
import ActionButton from "components/common/ActionButton";
import { DataBoundary, Spinner } from "components/common/States";
import { Field, TextInput, SelectInput } from "components/common/FormFields";
import { useCollection } from "hooks/useCollection";
import { api, apiFetch } from "api/client";
import { formatDate } from "lib/format";
import { useFeatureAvailability } from "hooks/useFeatureAvailability";

const EMPTY = {
	name: "",
	host: "vm-qemu",
	port: 22,
	username: "root",
	environment: "staging",
	auth_type: "private_key",
	startup_command: "",
	stop_command: "",
	restart_command: "",
	health_command: "",
	desktop_url: "",
	cpu_cores: 2,
	memory_mb: 2048,
	disk_gb: 20,
	os_image: "",
	iso_url: "",
	display: "std",
	network: "none",
	acceleration: "tcg",
	boot_from: "iso",
};
const NUMBERS = ["port", "cpu_cores", "memory_mb", "disk_gb"];
const MEMORY_OPTIONS = [
	512, 1024, 2048, 3072, 4096, 6144, 8192, 12288, 16384, 32768,
].map((mb) => ({
	value: String(mb),
	label: mb >= 1024 ? `${mb / 1024} ГБ` : `${mb} МБ`,
}));
const CPU_OPTIONS = [1, 2, 4].map((count) => ({
	value: String(count),
	label: `${count} ${count === 1 ? "ядро" : count < 5 ? "ядра" : "ядер"}`,
}));
const DISPLAY_OPTIONS = [
	{ value: "std", label: "Стандартный VGA" },
	{ value: "virtio", label: "VirtIO GPU" },
	{ value: "qxl", label: "QXL" },
	{ value: "cirrus", label: "Cirrus (совместимость)" },
];
const ACCEL_OPTIONS = [{ value: "tcg", label: "Программная (TCG)" }];
const BOOT_OPTIONS = [
	{ value: "iso", label: "Установочный образ (ISO)" },
	{ value: "disk", label: "Виртуальный диск" },
];
const OS_OPTIONS = [
	"Fedora Xfce Live 45",
	"Fedora Workstation 45",
	"Ubuntu 24.04 LTS",
	"Debian 12",
	"Alpine Linux 3.21",
	"Другая",
].map((value) => ({ value, label: value }));
const STATUS = {
	running: "Команда / health check успешны",
	stopped: "Команда остановки выполнена",
	failed: "Ошибка",
	unknown: "Состояние не определено",
	not_configured: "Не проверено",
};
const COMMANDS = [
	["startup_command", "Запуск"],
	["stop_command", "Остановка"],
	["restart_command", "Перезапуск"],
	["health_command", "Проверка состояния"],
];

export default function VirtualMachines({ settingsVm, onDone }) {
	const feature = useFeatureAvailability("virtual_machines");
	if (!feature.available)
		return (
			<section className="panel">
				<p role="status" className="text-sm text-muted-foreground">
					{feature.reason}
				</p>
			</section>
		);
	return <AvailableVirtualMachines settingsVm={settingsVm} onDone={onDone} />;
}

function AvailableVirtualMachines({ settingsVm, onDone }) {
	const machines = useCollection("VirtualMachine", {
		sort: "-updated_date",
		enabled: !settingsVm,
	});
	const [editing, setEditing] = useState(settingsVm?.id || null);
	const [kind, setKind] = useState(
		!settingsVm || settingsVm.host === "vm-qemu" ? "qemu" : "ssh",
	);
	const [form, setForm] = useState(() =>
		settingsVm
			? Object.fromEntries(
					Object.keys(EMPTY).map((key) => [
						key,
						settingsVm[key] ?? EMPTY[key],
					]),
				)
			: EMPTY,
	);
	const [errors, setErrors] = useState({});
	const [sshSecret, setSSHSecret] = useState("");
	const [fingerprint, setFingerprint] = useState("");
	const [busy, setBusy] = useState("");
	const search = useSearch();
	const navigate = useNavigate();
	useEffect(() => {
		if (!settingsVm && search.edit)
			void navigate({
				to: `/virtual-machines/${encodeURIComponent(search.edit)}/screen`,
				search: { settings: "true" },
				replace: true,
			});
	}, [search.edit, settingsVm, navigate]);
	const set = (key) => (event) =>
		setForm((value) => ({ ...value, [key]: event.target.value }));

	const edit = (vm) => {
		setKind(!vm || vm.host === "vm-qemu" ? "qemu" : "ssh");
		setEditing(vm?.id || "new");
		setForm(
			Object.fromEntries(
				Object.keys(EMPTY).map((key) => [key, vm?.[key] ?? EMPTY[key]]),
			),
		);
		setErrors({});
		setSSHSecret("");
		setFingerprint("");
	};
	const save = async (event) => {
		event.preventDefault();
		if (busy) return;
		const invalid = {};
		if (kind === "ssh" && (editing === "new" || sshSecret || fingerprint)) {
			if (!sshSecret)
				invalid.ssh_secret = "Введите пароль или приватный ключ.";
			if (!/^SHA256:[A-Za-z0-9+/]{43}$/.test(fingerprint))
				invalid.fingerprint =
					"Введите SHA256 fingerprint ключа сервера.";
		}
		for (const key of ["name", "host", "username"]) {
			if (!form[key].trim()) invalid[key] = "Заполните поле.";
		}
		if (
			!Number.isInteger(Number(form.port)) ||
			Number(form.port) < 1 ||
			Number(form.port) > 65535
		)
			invalid.port = "Укажите порт от 1 до 65535.";
		if (Object.keys(invalid).length) {
			setErrors(invalid);
			return;
		}
		setBusy("save");
		setErrors({});
		try {
			const data = { ...form };
			for (const key of NUMBERS) data[key] = Number(form[key]);
			let id = editing;
			if (editing === "new") {
				const created = await api.entities.VirtualMachine.create(data);
				id = created.id;
				setEditing(id);
			} else await api.entities.VirtualMachine.update(editing, data);
			if (kind === "ssh" && sshSecret) {
				await apiFetch(`/api/virtual-machines/${id}/credentials`, {
					method: "PUT",
					body: {
						auth_type: form.auth_type,
						secret: sshSecret,
						host_fingerprint: fingerprint,
					},
				});
				setSSHSecret("");
				setFingerprint("");
			}
			if (settingsVm) {
				await onDone?.(true);
				toast.success("Настройки VM сохранены");
				return;
			}
			setEditing(null);
			await machines.reload();
			toast.success(
				kind === "qemu"
					? "Конфигурация VM сохранена. Теперь её можно запустить."
					: "SSH-подключение сохранено",
			);
		} catch (error) {
			setErrors(error?.data?.error?.fields || {});
			toast.error(error.message);
		} finally {
			setBusy("");
		}
	};

	return (
		<div className="vm-manager space-y-8">
			{!settingsVm && (
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p className="text-[13px] text-muted-foreground">
						Управляйте запуском, остановкой и настройками
						виртуальных машин.
					</p>
					<ActionButton onClick={() => edit(null)} disabled={!!busy}>
						<Plus /> Добавить машину
					</ActionButton>
				</div>
			)}
			{editing && (
				<form
					onSubmit={save}
					className="panel grid min-w-0 gap-3 sm:grid-cols-2"
					noValidate
				>
					<h2 className="text-[16px] font-semibold sm:col-span-2">
						{editing === "new"
							? "Добавление машины"
							: "Настройки машины"}
					</h2>
					{editing === "new" && (
						<fieldset className="mb-4 sm:col-span-2">
							<legend className="mb-2 text-sm font-medium">
								Способ подключения
							</legend>
							<div className="flex flex-wrap gap-6">
								{[
									["qemu", "Управляемая VM · QEMU"],
									["ssh", "Существующая VM · SSH"],
								].map(([value, label]) => (
									<label
										key={value}
										className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
									>
										<input
											type="radio"
											name="vm-kind"
											value={value}
											checked={kind === value}
											onChange={() => {
												setKind(value);
												setErrors({});
												setForm((current) => ({
													...current,
													host:
														value === "qemu"
															? "vm-qemu"
															: "",
													username:
														value === "qemu"
															? "root"
															: "",
												}));
											}}
										/>
										{label}
									</label>
								))}
							</div>
							<p className="mt-2 text-sm text-muted-foreground">
								{kind === "qemu"
									? "Каждая VM получает отдельный процесс QEMU и диск своего рабочего пространства. ISO подключает администратор контроллера."
									: "Машина уже должна существовать. Для Oracle VirtualBox создайте её в менеджере VirtualBox и включите SSH в гостевой ОС."}
							</p>
						</fieldset>
					)}
					<h3 className="mt-4 sm:col-span-2">Основные параметры</h3>
					<Field label="Название VM" error={errors.name}>
						<TextInput
							value={form.name}
							onChange={set("name")}
							required
						/>
					</Field>
					<Field label="Хост / IP" error={errors.host}>
						<TextInput
							value={form.host}
							readOnly={kind === "qemu"}
							onChange={set("host")}
							placeholder="vm.company.dev"
							required
						/>
					</Field>
					{kind !== "qemu" && (
						<>
							<h3 className="mt-6 sm:col-span-2">
								Доступ к терминалу
							</h3>
							<Field
								label="SSH-пользователь"
								error={errors.username}
							>
								<TextInput
									value={form.username}
									onChange={set("username")}
									autoComplete="off"
									required
								/>
							</Field>
							<Field label="SSH-порт" error={errors.port}>
								<TextInput
									type="number"
									min="1"
									max="65535"
									value={form.port}
									onChange={set("port")}
								/>
							</Field>
						</>
					)}
					<Field label="Окружение" error={errors.environment}>
						<SelectInput
							value={form.environment}
							onChange={set("environment")}
							options={[
								{ value: "development", label: "Development" },
								{ value: "staging", label: "Staging" },
								{ value: "production", label: "Production" },
							]}
						/>
					</Field>
					{kind !== "qemu" && (
						<>
							<Field
								label="Авторизация SSH"
								error={errors.auth_type}
							>
								<SelectInput
									value={form.auth_type}
									onChange={set("auth_type")}
									options={[
										{
											value: "private_key",
											label: "Отдельный приватный ключ",
										},
										{
											value: "password",
											label: "Пароль",
										},
									]}
								/>
							</Field>
							<Field
								label={
									form.auth_type === "password"
										? "Пароль SSH"
										: "Приватный SSH-ключ"
								}
								error={errors.ssh_secret}
								className="sm:col-span-2"
							>
								{form.auth_type === "password" ? (
									<TextInput
										type="password"
										autoComplete="new-password"
										value={sshSecret}
										onChange={(event) =>
											setSSHSecret(event.target.value)
										}
									/>
								) : (
									<textarea
										className="min-h-32 w-full rounded border p-2 font-mono text-sm"
										value={sshSecret}
										onChange={(event) =>
											setSSHSecret(event.target.value)
										}
										autoComplete="off"
									/>
								)}
							</Field>
							<Field
								label="SHA256 fingerprint SSH-сервера"
								error={errors.fingerprint}
								className="sm:col-span-2"
								hint="Получите у администратора машины: ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub"
							>
								<TextInput
									value={fingerprint}
									onChange={(event) =>
										setFingerprint(
											event.target.value.trim(),
										)
									}
									placeholder="SHA256:…"
								/>
							</Field>
							<p className="text-xs text-muted-foreground sm:col-span-2">
								Реквизиты хранятся зашифрованными отдельно для
								этой VM. При редактировании оставьте оба поля
								пустыми, чтобы сохранить текущий доступ.
							</p>
						</>
					)}
					{kind === "qemu" && (
						<>
							<h3 className="mt-4 text-[14px] font-semibold sm:col-span-2">
								Ресурсы виртуальной машины
							</h3>
							<Field label="Процессор" error={errors.cpu_cores}>
								<SelectInput
									value={String(form.cpu_cores)}
									onChange={set("cpu_cores")}
									options={CPU_OPTIONS}
								/>
							</Field>
							<Field
								label="Оперативная память"
								error={errors.memory_mb}
							>
								<SelectInput
									value={String(form.memory_mb)}
									onChange={set("memory_mb")}
									options={MEMORY_OPTIONS.filter(
										(option) =>
											Number(option.value) <= 4096,
									)}
								/>
							</Field>
							<Field
								label="Размер диска, ГБ"
								error={errors.disk_gb}
							>
								<TextInput
									type="number"
									min="1"
									max="32"
									value={form.disk_gb}
									onChange={set("disk_gb")}
								/>
							</Field>
							<Field
								label="Операционная система"
								error={errors.os_image}
							>
								<SelectInput
									value={form.os_image || "Другая"}
									onChange={set("os_image")}
									options={OS_OPTIONS}
								/>
							</Field>
							<Field label="Видеоадаптер" error={errors.display}>
								<SelectInput
									value={form.display}
									onChange={set("display")}
									options={DISPLAY_OPTIONS.filter(
										(option) => option.value === "std",
									)}
								/>
							</Field>
							<p className="self-center text-sm text-muted-foreground">
								Экран QEMU доступен во встроенной консоли noVNC.
							</p>
							<Field
								label="Виртуализация"
								error={errors.acceleration}
							>
								<SelectInput
									value={form.acceleration}
									onChange={set("acceleration")}
									options={ACCEL_OPTIONS}
								/>
							</Field>
							<Field label="Загрузка с" error={errors.boot_from}>
								<SelectInput
									value={form.boot_from}
									onChange={set("boot_from")}
									options={BOOT_OPTIONS}
								/>
							</Field>
						</>
					)}
					{kind !== "qemu" && (
						<Field
							label="Адрес графического экрана"
							hint="Полный HTTP(S)-адрес веб-клиента VM, например noVNC. Экран откроется на отдельной странице."
							error={errors.desktop_url}
							className="sm:col-span-2"
						>
							<TextInput
								value={form.desktop_url}
								onChange={set("desktop_url")}
								placeholder="http://localhost:16081/vnc.html"
							/>
						</Field>
					)}
					{kind === "qemu" && (
						<p className="text-[12px] text-muted-foreground sm:col-span-2">
							Изменения процессора, памяти и видеоадаптера
							применяются при следующем запуске VM.
						</p>
					)}
					{kind !== "qemu" && (
						<details className="sm:col-span-2">
							<summary className="cursor-pointer text-[13px] font-medium">
								Команды управления (необязательно)
							</summary>
							<div className="mt-3 grid gap-3 sm:grid-cols-2">
								{COMMANDS.map(([key, label]) => (
									<Field
										key={key}
										label={label}
										error={errors[key]}
									>
										<TextInput
											value={form[key]}
											onChange={set(key)}
											maxLength={4096}
										/>
									</Field>
								))}
							</div>
							<p className="mt-2 text-[12px] text-muted-foreground">
								Команды выполняются на SSH-хосте. Для создания
								или включения выключенной VM укажите хост
								гипервизора и его команды управления.
							</p>
						</details>
					)}
					<div className="flex gap-2 sm:col-span-2">
						<ActionButton type="submit" disabled={!!busy}>
							{busy === "save" ? <Spinner /> : <Save />} Сохранить
						</ActionButton>
						<ActionButton
							variant="outline"
							disabled={!!busy}
							onClick={() =>
								settingsVm ? onDone?.(false) : setEditing(null)
							}
						>
							Отмена
						</ActionButton>
					</div>
				</form>
			)}
			{!settingsVm && (
				<DataBoundary
					loading={machines.loading}
					error={machines.error}
					onRetry={machines.retry}
				>
					{machines.items.length === 0 ? (
						<p className="panel text-[14px] text-muted-foreground">
							Виртуальных машин пока нет. Добавьте конфигурацию
							QEMU.
						</p>
					) : (
						<ul className="gdf-list">
							{machines.items.map((vm) => (
								<li
									key={vm.id}
									className="vm-list-card flex-wrap"
									onClick={(event) => {
										if (
											event.target.closest(
												"a, button, input, select, textarea",
											) ||
											window.getSelection()?.toString()
										)
											return;
										void navigate({
											to: `/virtual-machines/${vm.id}/screen`,
											search: {},
										});
									}}
								>
									<div className="min-w-0 flex-1">
										<p className="gdf-list-title">
											{vm.name}
										</p>
										<p className="gdf-list-meta">
											{vm.username}@{vm.host}:{vm.port} ·{" "}
											{vm.environment}
										</p>
										<p className="gdf-list-meta">
											{[
												vm.os_image,
												vm.cpu_cores &&
													`${vm.cpu_cores} vCPU`,
												vm.memory_mb &&
													(vm.memory_mb >= 1024
														? `${vm.memory_mb / 1024} ГБ RAM`
														: `${vm.memory_mb} МБ RAM`),
												vm.disk_gb &&
													`${vm.disk_gb} ГБ диск`,
											]
												.filter(Boolean)
												.join(" · ")}
										</p>
										<p className="gdf-list-meta">
											{vm.host === "vm-qemu" &&
											vm.status === "running"
												? "Работает"
												: vm.host === "vm-qemu" &&
													  vm.status === "stopped"
													? "Остановлена"
													: STATUS[vm.status] ||
														vm.status}
											{vm.last_checked_at &&
												` · ${formatDate(vm.last_checked_at, "d MMM, HH:mm")}`}
										</p>
										{vm.last_error && (
											<p className="mt-1 break-all text-[12px] text-destructive">
												{vm.last_error}
											</p>
										)}
									</div>
									<div className="flex flex-wrap gap-2">
										{
											<Link
												to={`/virtual-machines/${vm.id}/screen`}
												className="vm-card-open ds-btn ds-btn-subtle"
												aria-label={`Открыть экран: ${vm.name}`}
											>
												<Monitor aria-hidden="true" />
												Открыть экран
											</Link>
										}
										<Link
											to={`/virtual-machines/${vm.id}/screen`}
											search={{ settings: "true" }}
											className="vm-card-settings ds-btn ds-btn-subtle"
										>
											<Settings aria-hidden="true" />
											Настройки
										</Link>
									</div>
								</li>
							))}
						</ul>
					)}
				</DataBoundary>
			)}
		</div>
	);
}