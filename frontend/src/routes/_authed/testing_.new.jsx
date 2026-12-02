import { defineRoute } from "lib/navigation";
import QuickCreate from "components/workitem/QuickCreate";
import { Route as list } from "./testing";

export const Route = defineRoute("/_authed/testing_/new")({
	head: () => ({ meta: [{ title: "Новый тест-кейс — GoDevFlow" }] }),
	component: NewTestCase,
});

function NewTestCase() {
	const List = list.component;
	return (
		<>
			<List />
			<QuickCreate entity="TestCase" />
		</>
	);
}
