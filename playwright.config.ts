import { defineConfig } from "@playwright/test";
import path from "node:path";

declare const process: { env: Record<string, string | undefined>; cwd(): string };

export const API_PORT = 8101;
export const AUTH_PORT = 8103;
export const WEB_PORT = 5273;
/** Signs the stand-in's tokens, and is the one setting that makes the API trust them. */
export const TEST_KEY = "accountable-e2e-signing-key-never-used-outside-tests";
export const PUBLISHABLE_KEY = "sb_publishable_made_up_for_the_browser_tests";
export const TODAY = "2026-06-15";
export const E2E_DB = path.resolve(process.cwd(), "e2e", ".data", "e2e.db");

/** Whatever the shell has, no test server may see the real settings. */
const NO_REAL_SETTINGS = { DATABASE_URL: "", SUPABASE_URL: "", SUPABASE_PUBLISHABLE_KEY: "" };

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
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "uv run python e2e/serve.py",
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...NO_REAL_SETTINGS,
        ACCOUNTABLE_DB: E2E_DB,
        ACCOUNTABLE_TODAY: TODAY,
        ACCOUNTABLE_E2E: "1",
        ACCOUNTABLE_TEST_AUTH: TEST_KEY,
        ACCOUNTABLE_API_PORT: String(API_PORT),
      },
    },
    {
      command: "uv run python e2e/fake_auth.py",
      url: `http://127.0.0.1:${AUTH_PORT}/_test/expired-token`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...NO_REAL_SETTINGS,
        ACCOUNTABLE_TEST_AUTH: TEST_KEY,
        ACCOUNTABLE_AUTH_PORT: String(AUTH_PORT),
      },
    },
    {
      command: "npm run dev -w frontend",
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...NO_REAL_SETTINGS,
        SUPABASE_URL: `http://127.0.0.1:${AUTH_PORT}`,
        SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
        ACCOUNTABLE_API_PORT: String(API_PORT),
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
      },
    },
  ],
});
