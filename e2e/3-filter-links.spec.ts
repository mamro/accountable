import { expect, test } from "./fixtures";

// Criterion 3: contact status filter; links between records.
test("filters contacts by status, with counts, combined with search", async ({ page }) => {
  await page.goto("/contacts");
  const rows = page.getByRole("table", { name: "contacts" }).locator("tbody tr");
  const filter = page.getByRole("radiogroup", { name: "Filter by status" });
  await expect(filter.getByRole("radio", { name: /All/ })).toContainText("28");
  await expect(filter.getByRole("radio", { name: /Lead/ })).toContainText("10");
  await expect(filter.getByRole("radio", { name: /Qualified/ })).toContainText("8");
  await expect(filter.getByRole("radio", { name: /Customer/ })).toContainText("10");

  await filter.getByRole("radio", { name: /Lead/ }).click();
  await expect(rows).toHaveCount(10);
  await expect(rows.locator("td:nth-child(6)")).toHaveText(Array(10).fill("lead"));
  await page.getByLabel("Search contacts").fill("northwind");
  await expect(rows).toHaveCount(1);
  await page.getByLabel("Search contacts").fill("");
  await filter.getByRole("radio", { name: /Customer/ }).click();
  await expect(rows).toHaveCount(10);
  await filter.getByRole("radio", { name: /All/ }).click();
  await expect(rows).toHaveCount(28);
});

test("each record's page links to the records it is tied to", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Northwind Logistics" }).click();
  await expect(page.getByRole("heading", { name: "Northwind Logistics", level: 1 })).toBeVisible();
  await expect(page.getByRole("table", { name: "contacts" }).locator("tbody tr")).toHaveCount(3);
  await expect(page.getByRole("table", { name: "deals" }).locator("tbody tr")).toHaveCount(5);

  await page.getByRole("link", { name: "Priya Raman" }).first().click();
  await expect(page.getByRole("heading", { name: "Priya Raman", level: 1 })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Northwind Logistics" }).first().click();
  await expect(page.getByRole("heading", { name: "Northwind Logistics", level: 1 })).toBeVisible();

  await page.getByRole("link", { name: "Warehouse routing upgrade" }).click();
  await expect(
    page.getByRole("heading", { name: "Warehouse routing upgrade", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Priya Raman" }).click();
  await expect(page.getByRole("link", { name: "Warehouse routing upgrade" }).first()).toBeVisible();

  await page.goto("/deals/9999");
  await expect(page.getByText("We can't find that deal.")).toBeVisible();
  await page.getByRole("link", { name: "Back to deals" }).click();
  await expect(page).toHaveURL(/\/deals$/);
});
