import { defineRoute as createFileRoute } from "lib/navigation";
import { ForgotPasswordPage } from "components/auth/ForgotPasswordPage";

export const Route = createFileRoute("/forgot-password")({
	ssr: false,
	head: () => ({ meta: [{ title: "Восстановление доступа — GoDevFlow" }] }),
	component: ForgotPasswordPage,
});
