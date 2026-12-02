import { defineRoute as createFileRoute } from "lib/navigation";
import { ResetPasswordPage } from "components/auth/ResetPasswordPage";

export const Route = createFileRoute("/reset-password")({
	ssr: false,
	head: () => ({ meta: [{ title: "Новый пароль — GoDevFlow" }] }),
	component: ResetPasswordPage,
});
