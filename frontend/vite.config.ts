import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

declare const process: { env: Record<string, string | undefined> };

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? "5173");

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The settings live in .env at the repo root. Only names starting with SUPABASE_ reach the
  // browser, so DATABASE_URL never can.
  envDir: "..",
  envPrefix: ["SUPABASE_"],
  server: {
    host: "localhost",
    port: webPort,
    strictPort: true,
    proxy: { "/api": `http://127.0.0.1:${apiPort}` },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "node",
    css: { include: [/styles\.css\?raw/] }, // the contrast test reads the tokens as text
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts"], // the logic; the screens are covered by the Playwright tests
      exclude: ["src/**/*.test.{ts,tsx}"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
