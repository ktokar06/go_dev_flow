import { Link } from "lib/navigation";
import MemberAvatar from "components/team/MemberAvatar";
import { memberByName, useMemberIndex } from "hooks/useMemberIndex";
import { cn } from "lib/utils";

export default function AssigneeLink({
	name,
	showName = false,
	size = "xs",
	className,
}) {
	const index = useMemberIndex();
	const member = memberByName(index, name);

	const content = (
		<>
			<MemberAvatar member={member} name={name} size={size} />
			{showName && (
				<span className="truncate">{name || "Не назначен"}</span>
			)}
		</>
	);

	if (!member) {
		return (
			<span className={cn("inline-flex items-center gap-1.5", className)}>
				{content}
			</span>
		);
	}

	return (
		<Link
			to="/team/$memberId"
			params={{ memberId: member.id }}
			title={`Профиль: ${member.name}`}
			className={cn(
				"inline-flex max-w-full items-center gap-1.5 transition hover:text-accent",
				showName && "text-[11.5px]",
				className,
			)}
		>
			{content}
		</Link>
	);
}