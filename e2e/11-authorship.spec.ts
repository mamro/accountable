import type { Page } from "@playwright/test";
import { WEB_PORT } from "../playwright.config";
import { USERS, expect, sessionFrom, startSignedInAs, test, tokensFor } from "./fixtures";

const authorLines = (page: Page) => page.getByTestId("author-lines");

async function addOrganization(page: Page, name: string) {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).first().click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name }).click();
}

test("a record added in the app shows who added it, and so do its timeline entries", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  await page.getByLabel("Name").fill("Authored deal");
  await page.getByLabel("Organization").selectOption({ label: "Northwind Logistics" });
  await page.getByLabel("Value (USD)").fill("1200");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Authored deal" }).click();
  await expect(authorLines(page).first()).toHaveText("Added by ana@example.com");

  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Description").fill("First call");
  await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByTestId("timeline-entry").first()).toContainText(
    "Added by ana@example.com",
  );
  await expect(page.getByTestId("timeline-entry").first()).not.toContainText("Last changed by");
});

test("a sample record shows Sample data as its author", async ({ page }) => {
  await page.goto("/organizations/1");
  await expect(authorLines(page).first()).toHaveText("Added by Sample data");
  await page.goto("/deals/1");
  await expect(authorLines(page).first()).toHaveText("Added by Sample data");
  await expect(page.getByTestId("timeline-entry").first()).toContainText("Added by Sample data");
});

test("an edit by another person adds who last changed it", async ({ page, browser, request }) => {
  await addOrganization(page, "Shared Partners");
  const detailUrl = page.url();
  await expect(authorLines(page)).toHaveText("Added by ana@example.com");

  const other = await browser.newContext({
    baseURL: `http://localhost:${WEB_PORT}`,
    timezoneId: "UTC",
    locale: "en-US",
    viewport: { width: 1440, height: 1000 },
  });
  const bo = await other.newPage();
  await startSignedInAs(bo, sessionFrom(await tokensFor(request, USERS.bo)));
  await bo.goto(detailUrl);
  await bo.getByRole("button", { name: "Edit", exact: true }).click();
  await bo.getByLabel("Industry").fill("Consulting");
  await bo.getByRole("button", { name: "Save" }).click();
  await expect(authorLines(bo)).toContainText("Last changed by bo@example.com");
  await other.close();

  await page.reload();
  await expect(authorLines(page)).toContainText("Added by ana@example.com");
  await expect(authorLines(page)).toContainText("Last changed by bo@example.com");
});

test("editing a sample record keeps Sample data as its author", async ({ page }) => {
  await page.goto("/organizations/1");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Industry").fill("Shipping");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(authorLines(page)).toContainText("Added by Sample data");
  await expect(authorLines(page)).toContainText("Last changed by ana@example.com");
});
