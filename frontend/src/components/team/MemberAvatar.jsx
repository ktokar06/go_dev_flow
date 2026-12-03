import { useEffect, useState } from "react";
import { createFileSignedUrl } from "api/files";
import { initials } from "lib/format";
import { cn } from "lib/utils";

const SIZES = {
	xs: "h-5 w-5 text-[9px]",
	sm: "h-8 w-8 text-[10.5px]",
	md: "h-9 w-9 text-[11px]",
	lg: "h-20 w-20 text-[22px]",
};

const signedCache = new Map();

export default function MemberAvatar({ member, name, size = "md", className }) {
	const uri = member?.photo_uri;
	const [url, setUrl] = useState(() =>
		uri ? signedCache.get(uri) || null : null,
	);

	useEffect(() => {
		if (!uri) {
			setUrl(null);
			return undefined;
		}
		if (signedCache.has(uri)) {
			setUrl(signedCache.get(uri));
			return undefined;
		}
		let alive = true;
		createFileSignedUrl(uri)
			.then((signed_url) => {
				if (!signed_url) return;
				signedCache.set(uri, signed_url);
				if (alive) setUrl(signed_url);
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	}, [uri]);

	return (
		<span
			className={cn(
				"grid shrink-0 place-items-center overflow-hidden rounded-full bg-muted font-semibold text-foreground/70",
				SIZES[size] || SIZES.md,
				className,
			)}
		>
			{url ? (
				<img
					src={url}
					alt={member?.name || name || "Фото сотрудника"}
					className="h-full w-full object-cover"
				/>
			) : (
				initials(member?.name || name)
			)}
		</span>
	);
}