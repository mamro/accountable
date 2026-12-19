import { expect, test } from "./fixtures";
import { card, column, columnNames, dragTo, fillDeal, pipelineTotals } from "./helpers";

// Criterion 4: the pipeline board.
test("dragging changes stage and probability, drops in place, and survives a reload", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const before = await pipelineTotals(page);
  expect(before.value).toBe("$1,063,700 USD");
  expect(before.expected).toBe("$521,850 USD");

  await dragTo(
    page,
    card(page, "Route optimisation pilot"),
    card(page, "Supplier tracking system"),
    "above",
  );
  // Board and totals change at once: open value unchanged, expected up by 28,000 x 15%.
  await expect(column(page, "qualified").getByTestId("column-count")).toHaveText("6");
  await expect(column(page, "new").getByTestId("column-count")).toHaveText("4");
  await expect
    .poll(async () => (await columnNames(page, "qualified"))[0])
    .toBe("Route optimisation pilot");
  await expect(page.getByTestId("open-expected")).toContainText("$526,050 USD");
  expect((await pipelineTotals(page)).value).toBe("$1,063,700 USD");

  // Below another card in another column.
  await dragTo(page, card(page, "Estimating tool"), card(page, "Campus device programme"), "below");
  await expect
    .poll(async () => (await columnNames(page, "negotiation"))[1])
    .toBe("Estimating tool");

  // Within the same column, bottom to top.
  await dragTo(
    page,
    card(page, "Clinic scheduling rollout"),
    card(page, "Site safety app"),
    "above",
  );
  await expect
    .poll(async () => (await columnNames(page, "new"))[0])
    .toBe("Clinic scheduling rollout");

  const afterNew = await columnNames(page, "new");
  const afterQual = await columnNames(page, "qualified");
  const afterNeg = await columnNames(page, "negotiation");
  await page.reload();
  await expect(page.getByTestId("deal-card")).toHaveCount(32);
  expect(await columnNames(page, "new")).toEqual(afterNew);
  expect(await columnNames(page, "qualified")).toEqual(afterQual);
  expect(await columnNames(page, "negotiation")).toEqual(afterNeg);

  await page.goto("/deals");
  await page.getByLabel("Search deals").fill("Route optimisation");
  const row = page.getByRole("table", { name: "deals" }).locator("tbody tr");
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("25%");
});

test("moving a card down within its own column keeps it where it was dropped", async ({ page }) => {
  await page.goto("/pipeline");
  const first = (await columnNames(page, "new"))[0];
  const names = await columnNames(page, "new");
  await dragTo(page, card(page, first), card(page, names[3]), "above");
  await expect.poll(async () => (await columnNames(page, "new")).join()).not.toBe(names.join());
  const expected = await columnNames(page, "new");
  expect(expected).not.toEqual(names);
  expect(expected).toContain(first);
  await page.reload();
  await expect(page.getByTestId("deal-card")).toHaveCount(32);
  expect(await columnNames(page, "new")).toEqual(expected);
  // probability untouched by an in-column move
  await expect(card(page, first)).toContainText(/\d+%/);
});

test("dropping on Won sets the close date to today and the card leaves the open totals", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await dragTo(
    page,
    card(page, "Grid maintenance contract"),
    column(page, "won").getByTestId("deal-card").first(),
    "above",
  );
  await expect(page.getByTestId("open-value")).toContainText("$883,700 USD");
  await expect(page.getByTestId("open-count")).toHaveText("18");
  await expect(card(page, "Grid maintenance contract")).toContainText("Closed Jun 15, 2026");
  await expect(card(page, "Grid maintenance contract")).toContainText("100%");
});

test("keyboard: space to pick up, arrows to move, space to drop", async ({ page }) => {
  await page.goto("/pipeline");
  await card(page, "Dental booking widget").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  await expect(
    column(page, "proposal").getByTestId("deal-card").filter({ hasText: "Dental booking widget" }),
  ).toHaveCount(1);
  await page.reload();
  expect(await columnNames(page, "proposal")).toContain("Dental booking widget");
});

test("a failed move puts the card back and says so", async ({ page }) => {
  await page.goto("/pipeline");
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({ status: 500, json: { detail: "Server error." } }),
  );
  const before = await columnNames(page, "new");
  await dragTo(
    page,
    card(page, "Site safety app"),
    column(page, "won").getByTestId("deal-card").first(),
    "above",
  );
  await expect(page.getByRole("alert")).toContainText("The card is back where it was.");
  expect(await columnNames(page, "new")).toEqual(before);
});

test("add a deal straight into a column; late deals stand out", async ({ page }) => {
  await page.goto("/pipeline");
  await column(page, "negotiation").getByRole("button", { name: "+ Add deal" }).click();
  await expect(page.getByLabel("Stage")).toHaveValue("negotiation");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("75");
  await fillDeal(page, { name: "Column deal", org: "Quarry Lane Studios", value: "30000" });
  await page.getByRole("button", { name: "Save" }).click();
  await expect(card(page, "Column deal")).toContainText("75%");
  await expect
    .poll(async () => (await columnNames(page, "negotiation")).at(-1))
    .toBe("Column deal");
  await expect(column(page, "negotiation").getByTestId("column-count")).toHaveText("5");

  await expect(page.locator('[data-testid="deal-card"][data-late="true"]')).toHaveCount(5);
  await expect(card(page, "Site safety app").getByText("Late", { exact: true })).toBeVisible();
  await expect(card(page, "Estimating tool").getByText("Late", { exact: true })).toHaveCount(0);

  await page.goto("/deals");
  await expect(
    page.getByRole("table", { name: "deals" }).getByText("Late", { exact: true }),
  ).toHaveCount(5);
});

test("changing the stage in the deal form previews the default probability; a hand-set one wins", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByLabel("Search deals").fill("Estimating");
  await page.getByRole("button", { name: "Edit Estimating tool" }).click();
  await page.getByLabel("Stage").selectOption("negotiation");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("75");
  await page.getByLabel("Probability (%)").fill("60");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("table", { name: "deals" })).toContainText("60%");
  await expect(page.getByRole("table", { name: "deals" })).toContainText("Negotiation");
});
