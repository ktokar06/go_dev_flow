import { Outlet } from "lib/navigation";
import { DefaultCatchBoundary, NotFound } from "components/StatusError";
import { Toaster } from "components/ui/toaster";
import { AuthProvider } from "lib/AuthContext";

export const Route = {
	errorComponent: DefaultCatchBoundary,
	notFoundComponent: () => <NotFound />,
	component: RootComponent,
};

function RootComponent() {
	return (
		<AuthProvider>
			<Outlet />
			<Toaster />
		</AuthProvider>
	);
}
