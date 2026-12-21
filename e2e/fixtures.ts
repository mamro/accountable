import { expect, test as base, type APIRequestContext, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { API_PORT, AUTH_PORT, E2E_DB, TEST_KEY, TODAY } from "../playwright.config";

export const API = `http://127.0.0.1:${API_PORT}`;
export const AUTH = `http://127.0.0.1:${AUTH_PORT}`;
export const SHOTS = path.resolve(__dirname, "screenshots");

type Fixtures = { page: Page; consoleProblems: string[] };
type Options = { signedOut: boolean; user: TestUser };

/** The key that signs the stand-in's tokens, so a test can also start the API on its own. */
export const API_ENV = { ACCOUNTABLE_TEST_AUTH: TEST_KEY };

/** Made-up users of the sign-in stand-in (`e2e/fake_auth.py`). */
export const USERS = {
  ana: { email: "ana@example.com", password: "ana-test-password" },
  bo: { email: "bo@example.com", password: "bo-test-password" },
};
export type TestUser = (typeof USERS)[keyof typeof USERS];

const SESSION_KEY = "accountable-session";
const NOW_SECONDS = Date.parse(`${TODAY}T12:00:00Z`) / 1000;

interface Tokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: { email: string };
}

/** Signs in through the stand-in, the way the browser would. */
export async function tokensFor(request: APIRequestContext, user: TestUser): Promise<Tokens> {
  const response = await request.post(`${AUTH}/auth/v1/token?grant_type=password`, {
    data: { email: user.email, password: user.password },
  });
  expect(response.ok()).toBeTruthy();
  return response.json();
}

/** The session the browser keeps. The browser's clock is fixed at TODAY, so the expiry is too. */
export function sessionFrom(tokens: Tokens, accessToken = tokens.access_token) {
  return {
    accessToken,
    refreshToken: tokens.refresh_token,
    expiresAt: NOW_SECONDS + tokens.expires_in,
    email: tokens.user.email,
  };
}

/** Puts a session in the browser's storage before the app loads. Only once per tab, so signing
 *  out and reloading stays signed out. */
export async function startSignedInAs(page: Page, session: ReturnType<typeof sessionFrom>) {
  await page.addInitScript(
    ([key, saved]) => {
      if (sessionStorage.getItem("e2e-signed-in")) return;
      sessionStorage.setItem("e2e-signed-in", "1");
      localStorage.setItem(key, saved);
    },
    [SESSION_KEY, JSON.stringify(session)],
  );
}

export async function expiredAccessToken(request: APIRequestContext, email: string) {
  const response = await request.get(`${AUTH}/_test/expired-token?email=${email}`);
  return (await response.json()).access_token as string;
}

export async function makeRefreshFail(request: APIRequestContext, on = true) {
  await request.post(`${AUTH}/_test/refresh-fails`, { data: { on } });
}

/** Every test starts with the sample data, signed in as `user` (Ana unless a test says otherwise),
 *  and a browser clock fixed at the same "today" as the API. A test can start signed out with
 *  `test.use({ signedOut: true })`. Tests that ask for `consoleProblems` also get the console's
 *  errors and warnings collected, so they can assert there are none. */
export const test = base.extend<Fixtures & Options>({
  signedOut: [false, { option: true }],
  user: [USERS.ana, { option: true }],
  page: async ({ page, request, signedOut, user }, use) => {
    const tokens = await tokensFor(request, user);
    const reset = await request.post(`${API}/api/_e2e/reset`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    expect(reset.ok()).toBeTruthy();
    await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00Z`));
    if (!signedOut) await startSignedInAs(page, sessionFrom(tokens));
    await use(page);
  },
  consoleProblems: async ({ page }, use) => {
    const problems: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" || msg.type() === "warning")
        problems.push(`${msg.type()}: ${msg.text()}`);
    });
    page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));
    await use(problems);
  },
});

export { expect };

export async function shot(page: Page, name: string, dir = SHOTS) {
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
}

/** Starts a second, separate API process on the same database file: what a restart would see. */
export async function withFreshApiProcess<T>(
  port: number,
  fn: (base: string) => Promise<T>,
): Promise<T> {
  const child: ChildProcess = spawn("uv", ["run", "python", "e2e/serve.py"], {
    env: {
      ...process.env,
      ...API_ENV,
      DATABASE_URL: "",
      SUPABASE_URL: "",
      ACCOUNTABLE_DB: E2E_DB,
      ACCOUNTABLE_KEEP_DB: "1",
      ACCOUNTABLE_TODAY: TODAY,
      ACCOUNTABLE_API_PORT: String(port),
    },
    stdio: "ignore",
    shell: process.platform === "win32",
  });
  const base = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 60; i++) {
      try {
        await fetch(`${base}/api/meta`); // any answer, even "sign in", means it is listening
        break;
      } catch {
        /* not up yet */
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    return await fn(base);
  } finally {
    if (process.platform === "win32" && child.pid)
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else child.kill();
  }
}
