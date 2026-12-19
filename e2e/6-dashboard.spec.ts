import { expect, test } from "./fixtures";
import { pipelineTotals } from "./helpers";

// Criterion 6: dashboard figures match the data and react to changes.
test("marking a deal won changes the figures; the board's open total equals the dashboard's", async ({
  page,
}) => {
  await page.goto("/");
  const wonNote = page.getByTestId("won-this-month").locator("xpath=following-sibling::div");
  await expect(page.getByTestId("open-pipeline")).toContainText("$1,063,700 USD");
  await expect(page.getByTestId("won-this-month")).toContainText("$128,000 USD");
  await expect(wonNote).toHaveText("2 deals");
  await expect(page.getByTestId("late-deals")).toHaveText("5");
  await expect(page.getByTestId("funnel-new")).toContainText("100%");
  const wonBefore = await page.getByTestId("funnel-won").innerText();

  await page.goto("/pipeline");
  expect((await pipelineTotals(page)).value).toBe("$1,063,700 USD");

  await page.goto("/deals");
  await page.getByLabel("Search deals").fill("Grid maintenance");
  await page.getByRole("button", { name: "Edit Grid maintenance contract" }).click();
  await page.getByLabel("Stage").selectOption("won");
  await page.getByRole("button", { name: "Save" }).click();

  await page.goto("/");
  await expect(page.getByTestId("open-pipeline")).toContainText("$883,700 USD");
  await expect(page.getByTestId("won-this-month")).toContainText("$308,000 USD");
  await expect(wonNote).toHaveText("3 deals");
  expect(await page.getByTestId("funnel-won").innerText()).not.toBe(wonBefore);
  await expect(page.getByTestId("revenue-chart")).toHaveAttribute(
    "aria-label",
    /This month \$308,000 USD/,
  );
  const dashboardOpen = (await page.getByTestId("open-pipeline").innerText()).replace(/\s+/g, " ");

  await page.goto("/pipeline");
  expect((await pipelineTotals(page)).value).toBe(dashboardOpen);
});

test("a new follow-up appears on the dashboard", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Isla Brennan" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Description").fill("Call about the renewal");
  await page.getByLabel("Follow-up date (optional)").fill("2026-06-16");
  await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByTestId("timeline-entry").first()).toContainText("Call about the renewal");
  await page.goto("/");
  const item = page.getByTestId("follow-up").filter({ hasText: "Call about the renewal" });
  await expect(item).toContainText("Due tomorrow");
  await expect(item.getByRole("link", { name: "Isla Brennan" })).toBeVisible();
});
