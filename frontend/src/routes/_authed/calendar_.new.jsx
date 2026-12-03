import { defineRoute as createFileRoute } from "lib/navigation";
import { format, isValid, parseISO } from "lib/dates";
import CreatePage from "components/common/CreatePage";
import MeetingDialog from "components/calendar/MeetingDialog";
import { useCollection } from "hooks/useCollection";

export const Route = createFileRoute("/_authed/calendar_/new")({
	head: () => ({ meta: [{ title: "Новая встреча - GoDevFlow" }] }),
	validateSearch: (search) => ({
		date:
			typeof search.date === "string" &&
			/^\d{4}-\d{2}-\d{2}$/.test(search.date) &&
			isValid(parseISO(search.date))
				? search.date
				: undefined,
	}),
	component: NewMeeting,
});

function NewMeeting() {
	const { date } = Route.useSearch();
	const { items: projects } = useCollection("Project", { sort: "name" });
	return (
		<CreatePage
			title="Новая встреча"
			back="/calendar"
			search={{ date: date || format(new Date(), "yyyy-MM-dd") }}
			projects={projects}
			defaultDate={date || format(new Date(), "yyyy-MM-dd")}
		>
			{MeetingDialog}
		</CreatePage>
	);
}