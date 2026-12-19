import { defineConfig } from "@playwright/test";
import path from "node:path";

declare const process: { env: Record<string, string | undefined>; cwd(): string };

export const API_PORT = 8101;
export const WEB_PORT = 5273;
export const TODAY = "2026-06-15";
export const E2E_DB = path.resolve(process.cwd(), "e2e", ".data", "e2e.db");

export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    timezoneId: "UTC",
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "uv run python e2e/serve.py",
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ACCOUNTABLE_DB: E2E_DB,
        ACCOUNTABLE_TODAY: TODAY,
        ACCOUNTABLE_E2E: "1",
        ACCOUNTABLE_API_PORT: String(API_PORT),
      },
    },
    {
      command: "npm run dev -w frontend",
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { ACCOUNTABLE_API_PORT: String(API_PORT), ACCOUNTABLE_WEB_PORT: String(WEB_PORT) },
    },
  ],
});
