import { useEffect, useRef, useState } from "react";
import { defineRoute, Link, useSearch, useNavigate } from "lib/navigation";
import VirtualMachines from "components/directions/VirtualMachines";
import VmControls from "components/directions/VmControls";
import VmConsole from "components/directions/VmConsole";
import SSHConsole from "components/directions/SSHConsole";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { DataBoundary } from "components/common/States";
import ActionButton from "components/common/ActionButton";
import { ArrowLeft, Monitor, RefreshCw, Settings } from "components/ui/icons";

export const Route = defineRoute("/_authed/virtual-machines_/$vmId/screen")({
	head: () => ({ meta: [{ title: "Экран VM - GoDevFlow" }] }),
	component: MachineScreenPage,
});

function screenAddress(value) {
	if (!value)
		return {
			error: "Укажите адрес веб-клиента в настройках виртуальной машины.",
		};
	try {
		const url = new URL(value);
		if (
			!["http:", "https:"].includes(url.protocol) ||
			url.username ||
			url.password
		)
			return {
				error: "Нужен полный HTTP(S)-адрес без логина и пароля в URL.",
			};
		if (window.location.protocol === "https:" && url.protocol === "http:")
			return {
				error: "Для встраивания на HTTPS-страницу нужен HTTPS-адрес веб-клиента.",
				external: url.href,
			};
		if (url.origin === window.location.origin)
			return {
				error: "Укажите адрес отдельного веб-клиента VM, а не адрес GoDevFlow.",
			};
		return { url: url.href };
	} catch {
		return {
			error: "Проверьте адрес веб-клиента: он должен начинаться с http:// или https://.",
		};
	}
}

function MachineScreenPage() {
	const { vmId } = Route.useParams();
	const { user } = useAuth();
	const machine = useCollection("VirtualMachine", { id: vmId });
	const vm = machine.items[0];
	return (
		<div className="space-y-4">
			<Link to="/virtual-machines" className="ds-btn ds-btn-subtle">
				<ArrowLeft aria-hidden="true" />
				Виртуальные машины
			</Link>
			<DataBoundary
				loading={machine.loading}
				error={machine.error}
				onRetry={machine.retry}
				empty={!vm}
				emptyState={<p role="status">Виртуальная машина не найдена.</p>}
			>
				{vm && (
					<Screen
						key={`${user?.workspace?.id}:${vm.id}`}
						vm={vm}
						onSaved={machine.reload}
					/>
				)}
			</DataBoundary>
		</div>
	);
}

function Screen({ vm, onSaved }) {
	const search = useSearch();
	const navigate = useNavigate();
	const settings = search.settings === "true";
	const setSettings = (value) =>
		navigate({
			to: `/virtual-machines/${vm.id}/screen`,
			search: value ? { settings: "true" } : {},
		});
	const settingsPanel = useRef(null);
	const settingsButton = useRef(null);
	useEffect(() => {
		if (settings) {
			settingsPanel.current?.scrollTo(0, 0);
			settingsPanel.current
				?.querySelector("input")
				?.focus({ preventScroll: true });
		}
	}, [settings]);
	const closeSettings = async (saved) => {
		if (saved) await onSaved();
		setSettings(false);
		settingsButton.current?.focus({ preventScroll: true });
	};
	const address = screenAddress(vm.desktop_url);
	const [revision, setRevision] = useState(0);
	const [state, setState] = useState("loading");
	const [fullscreen, setFullscreen] = useState(false);
	const [error, setError] = useState("");
	const container = useRef(null);
	useEffect(() => {
		if (!address.url) return;
		const timeout = window.setTimeout(
			() =>
				setState((current) =>
					current === "loading" ? "slow" : current,
				),
			15000,
		);
		return () => window.clearTimeout(timeout);
	}, [address.url, revision]);
	useEffect(() => {
		const update = () =>
			setFullscreen(document.fullscreenElement === container.current);
		document.addEventListener("fullscreenchange", update);
		return () => document.removeEventListener("fullscreenchange", update);
	}, []);
	useEffect(() => {
		if (!fullscreen) return;
		const previous = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		const escape = (event) => {
			if (event.key === "Escape" && !document.fullscreenElement)
				setFullscreen(false);
		};
		window.addEventListener("keydown", escape);
		return () => {
			document.body.style.overflow = previous;
			window.removeEventListener("keydown", escape);
		};
	}, [fullscreen]);
	const toggleFullscreen = async () => {
		setError("");
		if (fullscreen) {
			setFullscreen(false);
			if (document.fullscreenElement === container.current)
				await document.exitFullscreen().catch(() => undefined);
			return;
		}
		setFullscreen(true);
		try {
			if (document.fullscreenEnabled)
				await container.current.requestFullscreen();
		} catch {
			setFullscreen(true);
		}
	};
	const status = {
		loading: "Загружаем веб-клиент…",
		loaded: "Веб-страница загружена. Состояние VM-соединения отображается внутри клиента.",
		slow: "Веб-клиент долго загружается. Проверьте адрес или откройте его в новой вкладке.",
		failed: "Не удалось загрузить веб-клиент. Проверьте его доступность и разрешение на встраивание.",
	}[state];
	return (
		<section
			ref={container}
			className={`vm-screen-page${fullscreen ? " is-expanded" : ""}`}
			aria-labelledby="vm-screen-title"
		>
			<header className="vm-screen-toolbar">
				<div className="min-w-0">
					<h1 id="vm-screen-title" className="break-words">
						{vm.name || "Виртуальная машина"}
					</h1>
					<p className="mt-1 text-sm text-muted-foreground">
						{vm.host === "vm-qemu" || vm.desktop_url
							? "Графический экран"
							: "SSH-терминал"}
					</p>
					<p role="status" className="mt-1 text-sm">
						{vm.status === "running"
							? vm.host === "vm-qemu"
								? "VM запущена · процесс QEMU работает"
								: "VM доступна"
							: vm.status === "stopped"
								? "VM остановлена"
								: "Состояние VM не подтверждено"}
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{!settings && (
						<VmControls
							vm={vm}
							actions={["start", "stop", "restart"]}
							onChange={async () => {
								await onSaved();
								setRevision((value) => value + 1);
							}}
						/>
					)}
					<ActionButton
						ref={settingsButton}
						variant="ghost"
						onClick={() => setSettings(!settings)}
					>
						<Settings aria-hidden="true" />
						{settings ? "К экрану VM" : "Настройки"}
					</ActionButton>
					{(address.url || vm.host === "vm-qemu") && !settings && (
						<>
							<ActionButton
								variant="outline"
								onClick={() => {
									setState("loading");
									setRevision((value) => value + 1);
								}}
							>
								<RefreshCw aria-hidden="true" />
								Перезагрузить экран
							</ActionButton>
							<ActionButton
								variant="outline"
								aria-pressed={fullscreen}
								onClick={toggleFullscreen}
							>
								{fullscreen
									? "Свернуть экран"
									: "На весь экран"}
							</ActionButton>
						</>
					)}
					{fullscreen && settings && (
						<ActionButton
							variant="outline"
							onClick={toggleFullscreen}
						>
							Свернуть экран
						</ActionButton>
					)}
					{!settings && (address.url || address.external) && (
						<a
							className="ds-btn ds-btn-primary"
							href={address.url || address.external}
							target="_blank"
							rel="noopener noreferrer"
						>
							В новой вкладке
						</a>
					)}
				</div>
			</header>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
			{settings && (
				<div ref={settingsPanel} className="vm-screen-settings">
					<VirtualMachines settingsVm={vm} onDone={closeSettings} />
				</div>
			)}
			<div hidden={settings} className="vm-screen-content">
				{vm.host === "vm-qemu" ? (
					<VmConsole vm={vm} revision={revision} />
				) : !vm.desktop_url ? (
					<SSHConsole vm={vm} revision={revision} />
				) : address.error ? (
					<div className="vm-screen-empty">
						<Monitor aria-hidden="true" className="h-8 w-8" />
						<h2>
							{vm.desktop_url
								? "Проверьте адрес экрана"
								: "Адрес экрана не настроен"}
						</h2>
						<p>{address.error}</p>
						<ActionButton onClick={() => setSettings(true)}>
							Настроить VM
						</ActionButton>
					</div>
				) : (
					<>
						<p
							role="status"
							className="text-sm text-muted-foreground"
						>
							{status}
						</p>
						<div className="vm-screen-viewport">
							<iframe
								key={`${revision}:${address.url}`}
								src={address.url}
								title={`Графический экран: ${vm.name}`}
								allow="fullscreen"
								referrerPolicy="no-referrer"
								onLoad={() => setState("loaded")}
								onError={() => setState("failed")}
							/>
						</div>
					</>
				)}
			</div>
		</section>
	);
}