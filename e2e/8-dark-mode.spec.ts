import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, shot, test } from "./fixtures";

const PROOF_DIR = path.resolve(__dirname, "..", "docs", "changes", "dark-mode");

// Dark token values from frontend/src/styles.css, as the browser reports them.
const DARK = {
  page: "rgb(13, 25, 34)",
  surface: "rgb(23, 41, 53)",
  raised: "rgb(32, 54, 68)",
  success: "rgb(111, 194, 154)",
  error: "rgb(240, 138, 122)",
  onFilled: "rgb(13, 25, 34)",
};
const LIGHT_PAGE = "rgb(241, 243, 243)";

const SECTIONS = ["/", "/organizations", "/contacts", "/deals", "/pipeline"];

type Choice = "Light" | "Dark" | "System";

async function choose(page: Page, choice: Choice) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitemradio", { name: choice }).click();
}

const theme = (page: Page) => page.locator("html");

test("a first visit is light, with no theme toggle in the sidebar", async ({ page }) => {
  await page.goto("/");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: /Switch to (dark|light) mode/ })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
});

test("the menu's Light and Dark switch the app", async ({ page }) => {
  await page.goto("/");
  await choose(page, "Dark");
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK.page);
  await choose(page, "Light");
  await expect(theme(page)).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_PAGE);
});

test("the menu marks the current choice", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("menuitemradio", { name: "Light" })).toBeChecked();
  await page.getByRole("menuitemradio", { name: "System" }).click();
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("menuitemradio", { name: "System" })).toBeChecked();
  await expect(page.getByRole("menuitemradio", { name: "Light" })).not.toBeChecked();
});

test("the choice survives a reload, and is set before the app mounts", async ({ page }) => {
  await page.goto("/");
  await choose(page, "Dark");

  let releaseApp = () => {};
  const appHeld = new Promise<void>((resolve) => (releaseApp = resolve));
  await page.route(/\/src\/main\.tsx/, async (route) => {
    await appHeld;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await page.waitForFunction(() => document.documentElement.hasAttribute("data-theme"));
  const beforeMount = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    rootChildren: document.getElementById("root")?.childElementCount,
  }));
  expect(beforeMount).toEqual({ theme: "dark", rootChildren: 0 });

  releaseApp();
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
});

test("a theme saved by the old toggle still works", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("accountable-theme", "dark"));
  await page.goto("/");
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
});

test.describe("System", () => {
  test("follows the device, including when it changes while the app is open", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await choose(page, "System");
    await expect(theme(page)).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(theme(page)).toHaveAttribute("data-theme", "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  });

  test("is applied before the app mounts after a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await choose(page, "System");
    await page.reload();
    await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  });

  test("is ignored by Light and Dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(theme(page)).toHaveAttribute("data-theme", "light");
    await choose(page, "Light");
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(theme(page)).toHaveAttribute("data-theme", "light");
  });
});

test("the menu opens and closes with the keyboard and returns focus to its button", async ({
  page,
}) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Account menu" });
  await button.focus();
  await expect(button).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(page.getByRole("menu")).toContainText("ana@example.com");
  await expect(page.getByRole("menuitemradio", { name: "Light" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(button).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitemradio", { name: "Light" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitemradio", { name: "Dark" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(theme(page)).toHaveAttribute("data-theme", "dark");
  await expect(button).toBeFocused();
});

test("the button shows the person's initials", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Account menu" })).toHaveText("AN");
});

test("the menu is on every section", async ({ page }) => {
  for (const url of SECTIONS) {
    await page.goto(url);
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
  }
});

test.describe("dark mode surfaces", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await choose(page, "Dark");
  });

  test("a dialog and its form use the raised dark colours", async ({ page }) => {
    await page.goto("/deals");
    await page.getByRole("button", { name: "Add deal" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveCSS("background-color", DARK.raised);
    await expect(dialog.getByLabel("Name")).toHaveCSS("background-color", DARK.surface);
  });

  test("the delete confirmation uses the dark error colours", async ({ page }) => {
    await page.goto("/deals");
    await page.getByRole("button", { name: "Delete Estimating tool" }).click();
    const confirm = page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true });
    await expect(confirm).toHaveCSS("background-color", DARK.error);
    await expect(confirm).toHaveCSS("color", DARK.onFilled);
  });

  test("a Won pill is filled green with dark text", async ({ page }) => {
    await page.goto("/deals");
    const pill = page.locator(".pill-won").first();
    await expect(pill).toHaveCSS("background-color", DARK.success);
    await expect(pill).toHaveCSS("color", DARK.onFilled);
  });

  test("a pipeline card sits on the dark surface", async ({ page }) => {
    await page.goto("/pipeline");
    await expect(page.getByTestId("deal-card").first()).toHaveCSS("background-color", DARK.surface);
  });

  test("charts take the accent from the dark tokens", async ({ page }) => {
    await page.goto("/");
    const line = page.getByTestId("revenue-chart").locator("path.recharts-line-curve");
    await expect(line).toHaveCSS("stroke", "rgb(117, 213, 232)");
  });

  test("the menu and the search results use the raised dark colours", async ({ page }) => {
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("menu")).toHaveCSS("background-color", DARK.raised);
    await page.keyboard.press("Escape");
    await page.getByRole("combobox", { name: "Search all records" }).fill("north");
    await expect(page.getByRole("listbox")).toHaveCSS("background-color", DARK.surface);
  });

  test("the sign-in screen is dark too", async ({ page }) => {
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page.getByRole("form", { name: "Sign in" })).toHaveCSS(
      "background-color",
      DARK.surface,
    );
    await expect(page.locator("body")).toHaveCSS("background-color", DARK.page);
  });
});

test("screenshots of the dashboard and the pipeline in both modes", async ({ page }) => {
  await page.goto("/");
  for (const mode of ["Light", "Dark"] as const) {
    await choose(page, mode);
    for (const [name, url] of [
      ["dashboard", "/"],
      ["pipeline", "/pipeline"],
    ]) {
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      await expect(page.getByText("Loading…")).toHaveCount(0);
      await shot(page, `${name}-${mode.toLowerCase()}`, PROOF_DIR);
    }
  }
});
