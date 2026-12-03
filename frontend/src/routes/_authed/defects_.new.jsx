import { defineRoute } from "lib/navigation";
import QuickCreate from "components/workitem/QuickCreate";
import { Route as list } from "./defects";

export const Route = defineRoute("/_authed/defects_/new")({
	head: () => ({ meta: [{ title: "Новый баг-репорт - GoDevFlow" }] }),
	validateSearch: (search) => ({
		case: typeof search.case === "string" ? search.case : undefined,
	}),
	component: NewDefect,
});

function NewDefect() {
	const { case: code } = Route.useSearch();
	const List = list.component;
	return (
		<>
			<List />
			<QuickCreate
				entity="Defect"
				initial={{ test_case_code: code || null }}
			/>
		</>
	);
}