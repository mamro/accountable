import { expect, test } from "./fixtures";

// Criterion 1: start, land on the dashboard, every screen has sample data.
test("lands on the dashboard with figures and every screen has data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(page.getByTestId("open-pipeline")).toContainText("$1,063,700 USD");
  await expect(page.getByTestId("funnel")).toBeVisible();
  await expect(page.getByTestId("revenue-chart")).toBeVisible();
  await expect(page.getByTestId("count-chart")).toBeVisible();
  await expect(page.getByTestId("follow-up").first()).toBeVisible();
  await expect(page.getByTestId("recent-activity").locator("li")).toHaveCount(10);

  const nav = page.getByRole("navigation", { name: "Main" });
  for (const [link, table, rows] of [
    ["Organizations", "organizations", 10],
    ["Contacts", "contacts", 28],
    ["Deals", "deals", 32],
  ] as const) {
    await nav.getByRole("link", { name: link }).click();
    await expect(page.getByRole("table", { name: table }).locator("tbody tr")).toHaveCount(rows);
  }
  await nav.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.getByTestId("deal-card")).toHaveCount(32);
});
