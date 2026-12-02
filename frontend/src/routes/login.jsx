import { defineRoute as createFileRoute } from "lib/navigation";
import { LoginPage } from "components/auth/LoginPage";

export const Route = createFileRoute("/login")({
	ssr: false,
	head: () => ({ meta: [{ title: "Вход — GoDevFlow" }] }),
	component: LoginPage,
});
