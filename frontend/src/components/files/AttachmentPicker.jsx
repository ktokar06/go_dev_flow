import { useRef, useState } from "react";
import { FolderUp, Loader2, Paperclip } from "components/ui/icons";
import ActionButton from "components/common/ActionButton";
import { uploadFiles } from "lib/files";

export default function AttachmentPicker({
	attachments = [],
	onChange,
	disabled = false,
}) {
	const filesInput = useRef(null);
	const folderInput = useRef(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	const handleSelect = async (event) => {
		const selected = event.target.files;
		if (!selected?.length) return;
		setBusy(true);
		setError("");
		try {
			const uploaded = await uploadFiles(selected);
			onChange([...attachments, ...uploaded]);
		} catch {
			setError("Не удалось загрузить файлы. Попробуйте ещё раз.");
		} finally {
			setBusy(false);
			event.target.value = "";
		}
	};

	return (
		<div className="space-y-2">
			<div className="flex flex-wrap items-center gap-2">
				<ActionButton
					variant="outline"
					size="sm"
					onClick={() => filesInput.current?.click()}
					disabled={disabled || busy}
				>
					{busy ? (
						<Loader2 className="h-3 w-3 animate-spin" />
					) : (
						<Paperclip className="h-3 w-3" />
					)}
					{busy ? "Загружаем…" : "Прикрепить файлы"}
				</ActionButton>
				<ActionButton
					variant="outline"
					size="sm"
					onClick={() => folderInput.current?.click()}
					disabled={disabled || busy}
				>
					<FolderUp className="h-3 w-3" />
					Прикрепить папку
				</ActionButton>
				<span className="text-[10.5px] text-muted-foreground">
					{attachments.length
						? `Прикреплено файлов: ${attachments.length}`
						: "PNG, JPEG, PDF, TXT или ZIP; до 25 МБ"}
				</span>
			</div>
			<input
				ref={filesInput}
				type="file"
				multiple
				hidden
				onChange={handleSelect}
			/>
			<input
				ref={folderInput}
				type="file"
				multiple
				hidden
				webkitdirectory=""
				directory=""
				onChange={handleSelect}
			/>
			{error && <p className="text-[11px] text-red-600">{error}</p>}
		</div>
	);
}