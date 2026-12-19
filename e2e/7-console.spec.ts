import { expect, shot, test } from "./fixtures";

// Criterion 7: no console errors or warnings on any screen, and a screenshot of each for a human.
const SCREENS: [string, string][] = [
  ["dashboard", "/"],
  ["organizations", "/organizations"],
  ["organization-detail", "/organizations/1"],
  ["contacts", "/contacts"],
  ["contact-detail", "/contacts/1"],
  ["deals", "/deals"],
  ["deal-detail", "/deals/1"],
  ["pipeline", "/pipeline"],
  ["not-found", "/nowhere"],
];

test("every screen is free of console errors and warnings", async ({ page, consoleProblems }) => {
  for (const [name, url] of SCREENS) {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText("Loading…")).toHaveCount(0);
    await shot(page, name);
  }
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  await shot(page, "deal-form");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Delete Estimating tool" }).click();
  await expect(page.getByTestId("delete-summary")).toBeVisible();
  await shot(page, "delete-confirmation");
  await page.keyboard.press("Escape");
  expect(consoleProblems).toEqual([]);
});
