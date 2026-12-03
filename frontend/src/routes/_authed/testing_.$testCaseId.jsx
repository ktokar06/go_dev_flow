import {
	Link,
	defineRoute as createFileRoute,
	useNavigate,
} from "lib/navigation";
import { FlaskConical } from "components/ui/icons";
import { toast } from "lib/toast";
import EmptyState from "components/common/EmptyState";
import { ErrorState, LoadingState } from "components/common/States";
import TestCaseView from "components/testing/TestCaseView";
import { useCollection } from "hooks/useCollection";
import { useAuth } from "lib/AuthContext";
import { createRecord, updateRecord } from "lib/records";

export const Route = createFileRoute("/_authed/testing_/$testCaseId")({
	head: () => ({ meta: [{ title: "Тест-кейс - GoDevFlow" }] }),
	component: TestCasePage,
});

function TestCasePage() {
	const { testCaseId } = Route.useParams();
	const navigate = useNavigate();
	const { user } = useAuth();
	const author = user?.full_name || user?.email || "Участник команды";
	const cases = useCollection("TestCase", { id: testCaseId });
	const { items: tasks } = useCollection("Task", { sort: "-created_date" });
	const { items: projects } = useCollection("Project", { sort: "name" });
	const { items: members } = useCollection("TeamMember", { sort: "name" });
	const { items: defects } = useCollection("Defect", {
		sort: "-created_date",
	});
	const comments = useCollection("TestCaseComment", {
		filter: { test_case_id: testCaseId },
		filterKey: testCaseId,
		sort: "created_date",
	});

	const testCase = cases.items.find((item) => item.id === testCaseId);

	if (cases.loading)
		return <LoadingState rows={6} label="Загружаем тест-кейс…" />;
	if (cases.error)
		return (
			<ErrorState
				title="Не удалось загрузить тест-кейс"
				error={cases.error}
				onRetry={cases.retry}
			/>
		);
	if (!testCase)
		return (
			<EmptyState
				icon={FlaskConical}
				title="Тест-кейс не найден"
				hint="Возможно, он был удалён или ссылка устарела."
				action={
					<Link to="/testing" className="ds-btn ds-btn-default">
						К тестированию
					</Link>
				}
			/>
		);

	const change = async (patch) => {
		const next = { ...patch, updated_date: new Date().toISOString() };
		const previous = cases.items;
		cases.setItems((items) =>
			items.map((item) =>
				item.id === testCase.id ? { ...item, ...next } : item,
			),
		);
		try {
			await updateRecord("TestCase", testCase.id, next);
		} catch (error) {
			cases.setItems(previous);
			toast.error(`Не сохранено: ${error?.message || "ошибка сервера"}`);
		}
	};

	const comment = async (body) => {
		await createRecord("TestCaseComment", {
			test_case_id: testCase.id,
			author_name: author,
			body,
		});
		await comments.reload();
	};

	const fileDefect = async () => {
		await change({ last_result: "failed" });
		navigate({ to: "/defects/new", search: { case: testCase.code } });
	};

	return (
		<TestCaseView
			testCase={testCase}
			projects={projects}
			members={members}
			tasks={tasks}
			defects={defects.filter(
				(defect) =>
					defect.test_case_code &&
					defect.test_case_code === testCase.code,
			)}
			comments={comments.items}
			author={author}
			onChange={change}
			onComment={comment}
			onFileDefect={fileDefect}
		/>
	);
}