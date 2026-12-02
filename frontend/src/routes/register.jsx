import { defineRoute as createFileRoute } from "lib/navigation";
import { RegisterPage } from "components/auth/RegisterPage";

export const Route = createFileRoute("/register")({
	ssr: false,
	head: () => ({ meta: [{ title: "Регистрация — GoDevFlow" }] }),
	component: RegisterPage,
});
