import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
	plugins: [react()],
	envDir: false,
	define: {
		"process.env.REACT_APP_API_BASE_URL": JSON.stringify(
			process.env.REACT_APP_API_BASE_URL || "",
		),
	},
	resolve: {
		alias: Object.fromEntries(
			[
				"api",
				"components",
				"hooks",
				"lib",
				"routes",
				"index.css",
				"app-ui.css",
				"workspace-theme.css",
			].map((name) => [
				name,
				fileURLToPath(new URL(`./src/${name}`, import.meta.url)),
			]),
		),
	},
	server: {
		host: "127.0.0.1",
		port: 5174,
		proxy: { "/api": { target: "http://127.0.0.1:8080", ws: true } },
	},
	build: { outDir: "build", sourcemap: false },
});