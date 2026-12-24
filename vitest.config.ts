import { defineConfig } from "vitest/config";

// Separate from vite.config.ts so running tests never regenerates the route tree.
export default defineConfig({
	test: {
		include: ["tests/**/*.test.{ts,tsx}"],
		env: {
			// Tests never reach a real database.
			VITE_PUBLIC_SUPABASE_URL: "http://127.0.0.1:9",
			VITE_PUBLIC_SUPABASE_ANON_KEY: "test",
		},
	},
});
