import { execFileSync } from "node:child_process";
import type { Page } from "@playwright/test";
import { E2E_DB, TODAY } from "../playwright.config";
import { API, USERS, expect, test, tokensFor, withFreshApiProcess } from "./fixtures";

const table = (page: Page, name: string) => page.getByRole("table", { name });

async function names(page: Page, name: string) {
  return (await table(page, name).locator("tbody tr td:first-child").allInnerTexts()).map((t) =>
    t.trim(),
  );
}

// Criterion 2: add, search, sort, edit, delete for the three tables; kept after reload and restart; reset.
test("organizations: add, search, sort, edit, delete with counts, reload", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).first().click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter a name.")).toBeVisible();
  await page.getByLabel("Name").fill("Zephyr Textiles");
  await page.getByLabel("Website").fill("nope");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter a website address such as example.com.")).toBeVisible();
  await page.getByLabel("Website").fill("zephyr.example.com");
  await page.getByLabel("Industry").fill("Textiles");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    table(page, "organizations").getByRole("link", { name: "Zephyr Textiles" }),
  ).toBeVisible();

  await page.getByLabel("Search organizations").fill("textil");
  expect(await names(page, "organizations")).toEqual(["Zephyr Textiles"]);
  await page.getByLabel("Search organizations").fill("no such company");
  await expect(page.getByText("No organizations match your search.")).toBeVisible();
  await page.getByLabel("Search organizations").fill("");

  // sort: default A to Z; a heading click sorts ascending, again descending, a third time back to the default
  const base = await names(page, "organizations");
  expect(base).toEqual([...base].sort((a, b) => a.localeCompare(b)));
  await page.getByRole("button", { name: "Name" }).click();
  expect(await names(page, "organizations")).toEqual(base);
  await page.getByRole("button", { name: "Name" }).click();
  expect(await names(page, "organizations")).toEqual([...base].reverse());
  await page.getByRole("button", { name: "Name" }).click();
  expect(await names(page, "organizations")).toEqual(base);

  await page.getByRole("button", { name: "Edit Zephyr Textiles" }).click();
  await page.getByLabel("Name").fill("Zephyr Fabrics");
  await page.getByRole("button", { name: "Save" }).click();
  await page.reload();
  await expect(page.getByRole("link", { name: "Zephyr Fabrics" })).toBeVisible();

  await page.getByRole("button", { name: "Delete Northwind Logistics" }).click();
  await expect(page.getByTestId("delete-summary")).toContainText(
    /Deleting Northwind Logistics also deletes 3 contacts, 5 deals and \d+ activities\./,
  );
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("link", { name: "Northwind Logistics" })).toBeVisible();

  await page.getByRole("button", { name: "Delete Zephyr Fabrics" }).click();
  await expect(page.getByTestId("delete-summary")).toHaveText(
    "Deleting Zephyr Fabrics does not delete anything else.",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("link", { name: "Zephyr Fabrics" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("link", { name: "Zephyr Fabrics" })).toHaveCount(0);
});

test("contacts: add, search, sort, edit, delete", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).first().click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter a first name.")).toBeVisible();
  await expect(page.getByText("Enter a last name.")).toBeVisible();
  await expect(page.getByText("Choose an organization.")).toBeVisible();
  await page.getByLabel("First name").fill("Zed");
  await page.getByLabel("Last name").fill("Aaronson");
  await page.getByLabel("Organization").selectOption({ label: "Brightleaf Software" });
  await page.getByLabel("Email").fill("zed@brightleaf.io");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Zed Aaronson" })).toBeVisible();

  await page.getByLabel("Search contacts").fill("aaronson brightleaf");
  expect(await names(page, "contacts")).toEqual(["Zed Aaronson"]);
  await page.getByLabel("Search contacts").fill("");

  await page.getByRole("button", { name: "Name" }).click();
  await page.getByRole("button", { name: "Name" }).click();
  expect((await names(page, "contacts"))[0]).toBe("Zoe Whitaker");

  await page.getByRole("button", { name: "Edit Zed Aaronson" }).click();
  await page.getByLabel("Job title").fill("Tester");
  await page.getByRole("dialog").getByLabel("Status").selectOption("customer");
  await page.getByRole("button", { name: "Save" }).click();
  await page.reload();
  await page.getByLabel("Search contacts").fill("Zed");
  await expect(table(page, "contacts")).toContainText("Tester");

  await page.getByRole("button", { name: "Delete Zed Aaronson" }).click();
  await expect(page.getByTestId("delete-summary")).toHaveText(
    "Deleting Zed Aaronson does not delete anything else.",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await page.reload();
  await page.getByLabel("Search contacts").fill("Zed");
  await expect(page.getByText("No contacts match your search.")).toBeVisible();
});

test("deals: add, search, sort, edit, delete", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  await page.getByLabel("Name").fill("Test harness deal");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Choose an organization.")).toBeVisible();
  await expect(page.getByText("Enter a value of 0 or more.")).toBeVisible();
  await page.getByLabel("Organization").selectOption({ label: "Saltmarsh Foods" });
  await page.getByLabel("Value (USD)").fill("-4");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter a value of 0 or more.")).toBeVisible();
  await page.getByLabel("Value (USD)").fill("12000");
  await page.getByLabel("Probability (%)").fill("101");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter a probability from 0 to 100.")).toBeVisible();
  await page.getByLabel("Probability (%)").fill("10");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Test harness deal" })).toBeVisible();

  await page.getByLabel("Search deals").fill("harness saltmarsh");
  expect(await names(page, "deals")).toEqual(["Test harness deal"]);
  await page.getByLabel("Search deals").fill("");
  await expect(table(page, "deals").locator("tbody tr")).toHaveCount(33);

  await page.getByRole("button", { name: "Value" }).click();
  await page.getByRole("button", { name: "Value" }).click();
  expect((await names(page, "deals"))[0]).toBe("Grid maintenance contract");

  await page.getByLabel("Search deals").fill("harness");
  await page.getByRole("button", { name: "Edit Test harness deal" }).click();
  await page.getByLabel("Value (USD)").fill("15000");
  await page.getByRole("button", { name: "Save" }).click();
  await page.reload();
  await page.getByLabel("Search deals").fill("harness");
  await expect(table(page, "deals")).toContainText("$15,000");

  await page.getByRole("button", { name: "Delete Test harness deal" }).click();
  await expect(page.getByTestId("delete-summary")).toHaveText(
    "Deleting Test harness deal does not delete anything else.",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await page.reload();
  await expect(table(page, "deals").locator("tbody tr")).toHaveCount(32);
});

test("changes survive a restart, and the reset command brings the sample data back", async ({
  page,
  request,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).first().click();
  await page.getByLabel("Name").fill("Persistent Partners");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Persistent Partners" })).toBeVisible();

  const headers = { Authorization: `Bearer ${(await tokensFor(request, USERS.ana)).access_token}` };

  // A brand new API process on the same file sees the change.
  await withFreshApiProcess(8102, async (base) => {
    const orgs = await (await fetch(`${base}/api/organizations`, { headers })).json();
    expect(orgs.map((o: { name: string }) => o.name)).toContain("Persistent Partners");
  });

  // The seed command (what `npm run seed` runs) puts the sample data back.
  const out = execFileSync("uv", ["run", "python", "-m", "backend.app.seed"], {
    env: { ...process.env, DATABASE_URL: "", ACCOUNTABLE_DB: E2E_DB, ACCOUNTABLE_TODAY: TODAY },
    shell: process.platform === "win32",
    encoding: "utf8",
  });
  expect(out).toContain("10 organizations");
  const orgs = await (await request.get(`${API}/api/organizations`, { headers })).json();
  expect(orgs).toHaveLength(10);
  expect(orgs.map((o: { name: string }) => o.name)).not.toContain("Persistent Partners");
  await page.reload();
  await expect(page.getByRole("link", { name: "Persistent Partners" })).toHaveCount(0);
  await expect(table(page, "organizations").locator("tbody tr")).toHaveCount(10);
});
