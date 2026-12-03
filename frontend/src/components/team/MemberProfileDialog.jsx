import { useEffect, useRef, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import {
	Field,
	SelectInput,
	TextArea,
	TextInput,
} from "components/common/FormFields";
import ActionButton from "components/common/ActionButton";
import MemberAvatar from "components/team/MemberAvatar";
import { uploadPrivateFile } from "api/files";
import { updateRecord } from "lib/records";
import { STREAM, options } from "lib/labels";
import { Camera, Loader2 } from "components/ui/icons";
import { SENIORITY_OPTIONS } from "lib/seniority";
import RoleSelection from "components/team/RoleSelection";

const EMPTY = {
	name: "",
	company: "GoDevFlow",
	team: "",
	team_lead: "",
	email: "",
	phone: "",
	role: "",
	stream: "backend",
	specialty: "",
	seniority: "Middle",
	capacity_hours: 8,
	hire_date: "",
	bio: "",
	photo_uri: "",
};

export default function MemberProfileDialog({
	member,
	open,
	onOpenChange,
	onSaved,
}) {
	const [form, setForm] = useState(EMPTY);
	const [busy, setBusy] = useState(false);
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState("");
	const photoInput = useRef(null);

	useEffect(() => {
		if (open && member) {
			setForm({
				name: member.name || "",
				company: member.company || "GoDevFlow",
				team: member.team || "",
				team_lead: member.team_lead || "",
				email: member.email || "",
				phone: member.phone || "",
				role: member.role || "",
				stream: member.stream || "backend",
				specialty: member.specialty || "",
				seniority: member.seniority || "",
				capacity_hours: member.capacity_hours ?? 8,
				hire_date: member.hire_date || "",
				bio: member.bio || "",
				photo_uri: member.photo_uri || "",
			});
			setError("");
		}
	}, [open, member]);

	const set = (key) => (event) =>
		setForm({ ...form, [key]: event.target.value });

	const uploadPhoto = async (event) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;
		setUploading(true);
		setError("");
		try {
			const { file_uri } = await uploadPrivateFile(file);
			setForm((prev) => ({ ...prev, photo_uri: file_uri }));
		} catch {
			setError("Не удалось загрузить фото. Попробуйте ещё раз.");
		} finally {
			setUploading(false);
		}
	};

	const submit = async (event) => {
		event.preventDefault();
		if (busy || !form.name.trim()) return;
		setError("");
		setBusy(true);
		try {
			await updateRecord("TeamMember", member.id, {
				...form,
				capacity_hours: Number(form.capacity_hours) || 8,
			});
			onOpenChange(false);
			await onSaved();
		} catch (reason) {
			setError(
				reason.message ||
					"Не удалось сохранить профиль. Попробуйте ещё раз.",
			);
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[560px]">
				<DialogHeader>
					<DialogTitle>Профиль сотрудника</DialogTitle>
				</DialogHeader>
				<form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
					<div className="flex items-center gap-3 sm:col-span-2">
						<MemberAvatar member={form} size="lg" />
						<div>
							<ActionButton
								variant="outline"
								size="sm"
								onClick={() => photoInput.current?.click()}
								disabled={uploading}
							>
								{uploading ? (
									<Loader2 className="h-3 w-3 animate-spin" />
								) : (
									<Camera className="h-3 w-3" />
								)}
								{uploading ? "Загружаем…" : "Загрузить фото"}
							</ActionButton>
							<p className="mt-1 text-[10.5px] text-muted-foreground">
								Фото (stored privately)
							</p>
							<input
								ref={photoInput}
								type="file"
								accept="image/*"
								hidden
								onChange={uploadPhoto}
							/>
						</div>
					</div>

					<div className="sm:col-span-2">
						<Field label="ФИО">
							<TextInput
								value={form.name}
								onChange={set("name")}
								placeholder="Имя Фамилия"
								required
							/>
						</Field>
					</div>
					<Field label="Почта">
						<TextInput
							type="email"
							value={form.email}
							onChange={set("email")}
							placeholder="anna@company.dev"
						/>
					</Field>
					<Field label="Компания">
						<TextInput
							value={form.company}
							onChange={set("company")}
							placeholder="GoDevFlow"
						/>
					</Field>
					<Field label="Команда">
						<TextInput
							value={form.team}
							onChange={set("team")}
							placeholder="Frontend Platform"
						/>
					</Field>
					<Field label="Руководитель команды">
						<TextInput
							value={form.team_lead}
							onChange={set("team_lead")}
							placeholder="Имя руководителя"
						/>
					</Field>
					<Field label="Телефон">
						<TextInput
							value={form.phone}
							onChange={set("phone")}
							placeholder="+7 900 000-00-00"
						/>
					</Field>
					<Field label="Направление">
						<SelectInput
							value={form.stream}
							onChange={set("stream")}
							options={options(STREAM)}
						/>
					</Field>
					<Field label="Специальность">
						<TextInput
							value={form.specialty}
							onChange={set("specialty")}
							placeholder="React-разработчик"
						/>
					</Field>
					<Field label="Должность">
						<TextInput
							value={form.role}
							onChange={set("role")}
							placeholder="Frontend Lead"
						/>
					</Field>
					<Field label="Грейд">
						<SelectInput
							value={form.seniority}
							onChange={set("seniority")}
							options={SENIORITY_OPTIONS}
						/>
					</Field>
					<Field label="Ёмкость, часов в день">
						<TextInput
							type="number"
							min="1"
							value={form.capacity_hours}
							onChange={set("capacity_hours")}
						/>
					</Field>
					<div className="sm:col-span-2">
						<Field label="В компании с">
							<TextInput
								type="date"
								value={form.hire_date}
								onChange={set("hire_date")}
							/>
						</Field>
					</div>
					<div className="sm:col-span-2">
						<Field label="О сотруднике">
							<TextArea
								value={form.bio}
								onChange={set("bio")}
								placeholder="Опыт, зона ответственности, чем помогает команде"
							/>
						</Field>
					</div>

					<div className="sm:col-span-2">
						<RoleSelection
							key={member?.id}
							roles={
								member?.professional_roles || [member?.stream]
							}
						/>
					</div>
					{error && (
						<p
							role="alert"
							className="text-[11px] text-red-600 sm:col-span-2"
						>
							{error}
						</p>
					)}

					<DialogFooter className="sm:col-span-2">
						<ActionButton
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={busy}
						>
							Отмена
						</ActionButton>
						<ActionButton
							type="submit"
							disabled={busy || !form.name.trim()}
						>
							{busy ? "Сохраняем…" : "Сохранить"}
						</ActionButton>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}