import { expect, test } from "./fixtures";

// Criterion 5: activities, follow-ups, stage-change entries.
test("log, edit and delete an activity with a follow-up on a contact", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Priya Raman" }).click();
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Enter a description.")).toBeVisible();
  await page.getByLabel("Type").selectOption("call");
  await page.getByLabel("Description").fill("Agreed the pilot scope");
  await page.getByLabel("Follow-up date (optional)").fill("2026-06-20");
  await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();

  const entries = page.getByTestId("timeline-entry");
  await expect(entries.first()).toContainText("Call");
  await expect(entries.first()).toContainText("Agreed the pilot scope");
  await expect(entries.first()).toContainText("Follow up Jun 20, 2026");

  await entries
    .first()
    .getByRole("button", { name: /^Edit call/ })
    .click();
  await page.getByLabel("Description").fill("Agreed the pilot scope and dates");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(entries.first()).toContainText("and dates");
  await entries
    .first()
    .getByRole("button", { name: /^Delete call/ })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Agreed the pilot scope and dates")).toHaveCount(0);
});

test("a deal's activity shows newest first, and on the main contact's timeline too", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Estimating tool" }).click();
  for (const text of ["First note", "Second note"]) {
    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel("Description").fill(text);
    await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByTestId("timeline-entry").first()).toContainText(text);
  }
  const texts = await page.getByTestId("timeline-entry").allInnerTexts();
  expect(texts[0]).toContain("Second note");
  expect(texts[1]).toContain("First note");

  await page.getByRole("link", { name: "Hugo Silva" }).click();
  await expect(page.getByTestId("timeline-entry").first()).toContainText("Second note");
});

test("follow-ups show on the dashboard as upcoming or overdue until marked done", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Estimating tool" }).click();
  for (const [text, date] of [
    ["Send the estimate", "2026-06-20"],
    ["Chase the estimate", "2026-06-10"],
  ]) {
    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel("Description").fill(text);
    await page.getByLabel("Follow-up date (optional)").fill(date);
    await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByTestId("timeline-entry").first()).toContainText(text);
  }
  await page.goto("/");
  const upcoming = page.getByTestId("follow-up").filter({ hasText: "Send the estimate" });
  const overdue = page.getByTestId("follow-up").filter({ hasText: "Chase the estimate" });
  await expect(upcoming).toContainText("Due in 5 days");
  await expect(overdue).toContainText("5 days overdue");
  const order = await page.getByTestId("follow-up").allInnerTexts();
  expect(order.findIndex((t) => t.includes("Chase the estimate"))).toBeLessThan(
    order.findIndex((t) => t.includes("Send the estimate")),
  );

  await overdue.getByRole("checkbox").click();
  await expect(overdue).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("follow-up").filter({ hasText: "Chase the estimate" })).toHaveCount(
    0,
  );
  await expect(page.getByTestId("follow-up").filter({ hasText: "Send the estimate" })).toHaveCount(
    1,
  );
});

test("a stage change adds its own entry to the deal and to recent activity", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Estimating tool" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").selectOption("negotiation");
  await page.getByRole("button", { name: "Save" }).click();
  const first = page.getByTestId("timeline-entry").first();
  await expect(first).toContainText("Stage change");
  await expect(first).toContainText("Moved from Proposal to Negotiation");
  await expect(first.getByRole("button")).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByTestId("recent-activity").locator("li").first()).toContainText(
    "Moved from Proposal to Negotiation",
  );
});
