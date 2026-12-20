import path from "node:path";
import { expect, shot, test } from "./fixtures";

const TOGGLE_TO_DARK = "Switch to dark mode";
const TOGGLE_TO_LIGHT = "Switch to light mode";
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

const SECTIONS = ["/", "/organizations", "/contacts", "/deals", "/pipeline"];

test("a first visit is light, with a toggle that offers dark mode", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: TOGGLE_TO_DARK })).toBeVisible();
});

test("the toggle switches to dark and back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: TOGGLE_TO_DARK }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", DARK.page);
  await page.getByRole("button", { name: TOGGLE_TO_LIGHT }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(241, 243, 243)");
  await expect(page.getByRole("button", { name: TOGGLE_TO_DARK })).toBeVisible();
});

test("the choice survives a reload, and is set before the app mounts", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: TOGGLE_TO_DARK }).click();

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
  await expect(page.getByRole("button", { name: TOGGLE_TO_LIGHT })).toBeVisible();
});

test("the toggle works from the keyboard, with a visible focus ring", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const toggle = page.getByRole("button", { name: TOGGLE_TO_DARK });
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS("outline-style", "solid");
  await expect(toggle).toHaveCSS("outline-width", "2px");

  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("the toggle is on every section", async ({ page }) => {
  for (const url of SECTIONS) {
    await page.goto(url);
    await expect(page.getByRole("button", { name: TOGGLE_TO_DARK })).toBeVisible();
  }
});

test.describe("dark mode surfaces", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: TOGGLE_TO_DARK }).click();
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
});

test("screenshots of the dashboard and the pipeline in both modes", async ({ page }) => {
  await page.goto("/");
  for (const mode of ["light", "dark"]) {
    if (mode === "dark") await page.getByRole("button", { name: TOGGLE_TO_DARK }).click();
    for (const [name, url] of [
      ["dashboard", "/"],
      ["pipeline", "/pipeline"],
    ]) {
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      await expect(page.getByText("Loading…")).toHaveCount(0);
      await shot(page, `${name}-${mode}`, PROOF_DIR);
    }
  }
});
