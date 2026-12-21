import type { APIRequestContext, Page } from "@playwright/test";
import { API, USERS, expect, test, tokensFor } from "./fixtures";

const box = (page: Page) => page.getByRole("combobox", { name: "Search all records" });
const listbox = (page: Page) => page.getByRole("listbox", { name: "Search results" });
const option = (page: Page, name: string) => listbox(page).getByRole("option", { name });

/** The sample data has no name that is in all three groups, so add a contact and a deal. */
async function addNorthContactAndDeal(request: APIRequestContext) {
  const headers = { Authorization: `Bearer ${(await tokensFor(request, USERS.ana)).access_token}` };
  const orgs = await (await request.get(`${API}/api/organizations`, { headers })).json();
  const org = orgs.find((o: { name: string }) => o.name === "Northwind Logistics");
  await request.post(`${API}/api/contacts`, {
    headers,
    data: { organization_id: org.id, first_name: "Northrop", last_name: "Quill" },
  });
  await request.post(`${API}/api/deals`, {
    headers,
    data: {
      name: "North depot refit",
      organization_id: org.id,
      value: 5000,
      close_date: "2026-09-01",
    },
  });
}

test("part of a name in lower case lists the organization, contact and deal under their headings", async ({
  page,
  request,
}) => {
  await addNorthContactAndDeal(request);
  await page.goto("/");
  await box(page).fill("north");
  await expect(listbox(page).getByRole("group")).toHaveCount(3);
  await expect(listbox(page).getByRole("group", { name: "Organizations" })).toContainText(
    "Northwind Logistics",
  );
  await expect(listbox(page).getByRole("group", { name: "Contacts" })).toContainText(
    "Northrop Quill",
  );
  await expect(listbox(page).getByRole("group", { name: "Contacts" })).toContainText(
    "Northwind Logistics",
  );
  await expect(listbox(page).getByRole("group", { name: "Deals" })).toContainText(
    "North depot refit",
  );
  const headings = await listbox(page)
    .getByRole("group")
    .evaluateAll((groups) => groups.map((g) => g.getAttribute("aria-label")));
  expect(headings).toEqual(["Organizations", "Contacts", "Deals"]);
});

test("picking a result opens its page and clears the box", async ({ page, request }) => {
  await addNorthContactAndDeal(request);
  const picks: [string, RegExp][] = [
    ["Northwind Logistics", /^\/organizations\/\d+$/],
    ["Northrop Quill", /^\/contacts\/\d+$/],
    ["North depot refit", /^\/deals\/\d+$/],
  ];
  for (const [name, path] of picks) {
    await page.goto("/pipeline");
    await box(page).fill("north");
    const row = listbox(page).getByRole("option", { name: new RegExp(`^${name}`) });
    await row.first().click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    expect(new URL(page.url()).pathname).toMatch(path);
    await expect(box(page)).toHaveValue("");
    await expect(listbox(page)).toHaveCount(0);
  }
});

test("the arrow keys move across groups, Enter opens the highlighted row and Escape closes", async ({
  page,
  request,
}) => {
  await addNorthContactAndDeal(request);
  await page.goto("/");
  await box(page).fill("north");
  await expect(option(page, /^Northwind Logistics$/)).toBeVisible();
  await box(page).press("ArrowDown");
  await expect(option(page, /^Northwind Logistics$/)).toHaveAttribute("aria-selected", "true");
  await box(page).press("ArrowDown");
  await expect(option(page, /^Northrop Quill/)).toHaveAttribute("aria-selected", "true");
  await box(page).press("ArrowDown");
  await expect(option(page, /^North depot refit/)).toHaveAttribute("aria-selected", "true");
  await box(page).press("ArrowDown");
  await expect(option(page, /^Northwind Logistics$/)).toHaveAttribute("aria-selected", "true");
  await box(page).press("ArrowUp");
  await expect(option(page, /^North depot refit/)).toHaveAttribute("aria-selected", "true");

  await box(page).press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "North depot refit" })).toBeVisible();

  await box(page).fill("north");
  await expect(listbox(page)).toBeVisible();
  await box(page).press("Escape");
  await expect(listbox(page)).toHaveCount(0);
});

test("the box announces the number of results and the highlighted row", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("northwind");
  await expect(page.getByRole("status").filter({ hasText: /results?/ })).toContainText(
    /^\d+ results?$/,
  );
  await box(page).press("ArrowDown");
  await expect(page.getByRole("status").filter({ hasText: /results?/ })).toContainText(
    "Organization: Northwind Logistics",
  );
});

test("a text with no match says so, and a blank box shows nothing", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("zzzz");
  await expect(listbox(page)).toContainText("Nothing matches “zzzz”");
  await box(page).fill("");
  await expect(listbox(page)).toHaveCount(0);
});

test("a failed search says so", async ({ page }) => {
  await page.route(/\/api\/search\?/, (route) =>
    route.fulfill({ status: 500, json: { detail: "boom" } }),
  );
  await page.goto("/");
  await box(page).fill("north");
  await expect(listbox(page)).toContainText("Search isn't working. Try again.");
});

test("the search boxes above the tables still filter the rows already loaded", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByLabel("Search organizations").fill("northwind");
  await expect(page.getByRole("link", { name: "Northwind Logistics" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Brightleaf Software" })).toHaveCount(0);
  await expect(listbox(page)).toHaveCount(0);
});
