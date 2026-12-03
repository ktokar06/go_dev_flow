import { useNavigate } from "lib/navigation";
import { toast } from "lib/toast";
import PageHeader from "components/common/PageHeader";
import { useAuth } from "lib/AuthContext";
import { hasPermission } from "lib/roles";

export default function CreatePage({
	title,
	back,
	search,
	permission,
	children: Form,
	...props
}) {
	const navigate = useNavigate();
	const { user } = useAuth();
	const leave = () => navigate({ to: back, search });
	return (
		<div className="mx-auto max-w-3xl space-y-5">
			<PageHeader title={title} />
			{permission && !hasPermission(user, permission) ? (
				<p role="alert">Недостаточно прав.</p>
			) : (
				<Form
					{...props}
					open
					onOpenChange={(open) => !open && leave()}
					onCreated={() => {
						toast.success("Сохранено");
						return leave();
					}}
				/>
			)}
		</div>
	);
}