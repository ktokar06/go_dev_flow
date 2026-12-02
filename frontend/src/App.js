import { RouterProvider } from "lib/navigation";
import { getRouter } from "./router";

const router = getRouter();

export default function App() {
	return <RouterProvider router={router} />;
}
