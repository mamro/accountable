import { expect, test as base, type Page } from "@playwright/test";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { API_PORT, E2E_DB, TODAY } from "../playwright.config";

export const API = `http://127.0.0.1:${API_PORT}`;
export const SHOTS = path.resolve(__dirname, "screenshots");

type Fixtures = { page: Page; consoleProblems: string[] };

/** Every test starts with the sample data, a browser clock fixed at the same "today" as the API,
 *  and a watch on the console: errors and warnings are collected so tests can assert there are none. */
export const test = base.extend<Fixtures>({
  consoleProblems: async ({}, use) => { await use([]); },
  page: async ({ page, request, consoleProblems }, use) => {
    const reset = await request.post(`${API}/api/_e2e/reset`);
    expect(reset.ok()).toBeTruthy();
    await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00Z`));
    page.on("console", (msg) => {
      if (msg.type() === "error" || msg.type() === "warning") consoleProblems.push(`${msg.type()}: ${msg.text()}`);
    });
    page.on("pageerror", (err) => consoleProblems.push(`pageerror: ${err.message}`));
    await use(page);
  },
});

export { expect };

export async function shot(page: Page, name: string) {
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
}

/** Starts a second, separate API process on the same database file: what a restart would see. */
export async function withFreshApiProcess<T>(port: number, fn: (base: string) => Promise<T>): Promise<T> {
  const child: ChildProcess = spawn("uv", ["run", "python", "e2e/serve.py"], {
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB, ACCOUNTABLE_KEEP_DB: "1", ACCOUNTABLE_TODAY: TODAY, ACCOUNTABLE_API_PORT: String(port) },
    stdio: "ignore", shell: process.platform === "win32",
  });
  const base = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 60; i++) {
      try { if ((await fetch(`${base}/api/meta`)).ok) break; } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, 500));
    }
    return await fn(base);
  } finally {
    if (process.platform === "win32" && child.pid) spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else child.kill();
  }
}
