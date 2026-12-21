import type { APIRequestContext, Page } from "@playwright/test";
import { TODAY } from "../playwright.config";
import {
  USERS,
  expect,
  expiredAccessToken,
  makeRefreshFail,
  sessionFrom,
  startSignedInAs,
  test,
  tokensFor,
  type TestUser,
} from "./fixtures";

const PAGES = [
  "/",
  "/organizations",
  "/organizations/1",
  "/contacts",
  "/contacts/1",
  "/deals",
  "/deals/1",
  "/pipeline",
];

async function signIn(page: Page, user: TestUser, password = user.password) {
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const signInForm = (page: Page) => page.getByRole("form", { name: "Sign in" });
const mainNav = (page: Page) => page.getByRole("navigation", { name: "Main" });

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
}

test.describe("signed out", () => {
  test.use({ signedOut: true });

  for (const url of PAGES) {
    test(`${url} asks for sign-in, then opens that page`, async ({ page }) => {
      await page.goto(url);
      await expect(signInForm(page)).toBeVisible();
      await expect(mainNav(page)).toHaveCount(0);
      await signIn(page, USERS.ana);
      await expect(mainNav(page)).toBeVisible();
      await expect(signInForm(page)).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe(url);
    });
  }

  test("a wrong password says so, without saying which part is wrong", async ({ page }) => {
    await page.goto("/");
    await signIn(page, USERS.ana, "not-the-password");
    await expect(page.getByRole("alert")).toHaveText("The email or password is wrong.");
    await expect(signInForm(page)).toBeVisible();
    await signIn(page, { ...USERS.ana, email: "nobody@example.com" });
    await expect(page.getByRole("alert")).toHaveText("The email or password is wrong.");
  });

  test("the sign-in screen has no link to sign up or to reset a password", async ({ page }) => {
    await page.goto("/");
    await expect(signInForm(page).getByRole("link")).toHaveCount(0);
  });

  test("a reload keeps you signed in", async ({ page }) => {
    await page.goto("/deals");
    await signIn(page, USERS.ana);
    await expect(mainNav(page)).toBeVisible();
    await page.reload();
    await expect(mainNav(page)).toBeVisible();
    await expect(signInForm(page)).toHaveCount(0);
  });

  test("the app shows a loading state, never the sign-in screen, while it works out who you are", async ({
    page,
    request,
  }) => {
    const tokens = await tokensFor(request, USERS.ana);
    // A session that has run out, so the app has to renew it before it knows.
    await startSignedInAs(page, { ...sessionFrom(tokens), expiresAt: 0 });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/grant_type=refresh_token/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/");
    await expect(page.getByRole("status")).toHaveText("Loading…");
    await expect(signInForm(page)).toHaveCount(0);
    release();
    await expect(mainNav(page)).toBeVisible();
  });

  test("a token the API refuses is renewed once and the app carries on", async ({
    page,
    request,
  }) => {
    const tokens = await tokensFor(request, USERS.ana);
    const expired = await expiredAccessToken(request, USERS.ana.email);
    await startSignedInAs(page, sessionFrom(tokens, expired));
    await page.goto("/organizations");
    await expect(page.getByRole("link", { name: "Northwind Logistics" })).toBeVisible();
    await expect(signInForm(page)).toHaveCount(0);
  });

  test("when the token is refused and cannot be renewed, you are back at the sign-in screen", async ({
    page,
    request,
  }) => {
    const tokens = await tokensFor(request, USERS.ana);
    const expired = await expiredAccessToken(request, USERS.ana.email);
    await startSignedInAs(page, sessionFrom(tokens, expired));
    await makeRefreshFail(request);
    try {
      await page.goto("/organizations");
      await expect(signInForm(page)).toBeVisible();
      await page.reload();
      await expect(signInForm(page)).toBeVisible();
    } finally {
      await makeRefreshFail(request, false);
    }
  });
});

test.describe("two tabs", () => {
  test.use({ signedOut: true });

  async function twoTabs(page: Page, request: APIRequestContext) {
    const tokens = await tokensFor(request, USERS.ana);
    const saved = sessionFrom(tokens);
    // Valid now, but due for renewal once the clock moves on a few minutes.
    await startSignedInAs(page, { ...saved, expiresAt: saved.expiresAt - 3540 });
    await page.goto("/organizations");
    await expect(mainNav(page)).toBeVisible();
    const other = await page.context().newPage();
    await other.goto("/organizations");
    await expect(mainNav(other)).toBeVisible();
    return other;
  }

  test("a renewal in one tab does not sign the other tab out", async ({ page, request }) => {
    const other = await twoTabs(page, request);
    const later = new Date(Date.parse(`${TODAY}T12:00:00Z`) + 120_000);
    await page.clock.setFixedTime(later);
    await mainNav(page).getByRole("link", { name: "Contacts" }).click();
    await expect(page.getByRole("heading", { name: "Contacts" })).toBeVisible();
    await mainNav(other).getByRole("link", { name: "Deals" }).click();
    await expect(other.getByRole("heading", { name: "Deals" })).toBeVisible();
    await expect(signInForm(other)).toHaveCount(0);
    await other.reload();
    await expect(mainNav(other)).toBeVisible();
  });

  test("Sign out in one tab signs the other tab out", async ({ page, request }) => {
    const other = await twoTabs(page, request);
    await signOut(page);
    await expect(signInForm(page)).toBeVisible();
    await expect(signInForm(other)).toBeVisible();
    await expect(mainNav(other)).toHaveCount(0);
  });
});

test("Sign out returns to the sign-in screen, and a reload stays signed out", async ({ page }) => {
  await page.goto("/contacts");
  await expect(mainNav(page)).toBeVisible();
  await signOut(page);
  await expect(signInForm(page)).toBeVisible();
  await page.reload();
  await expect(signInForm(page)).toBeVisible();
  await expect(mainNav(page)).toHaveCount(0);
});

test("the next person to sign in sees none of the previous person's data", async ({ page }) => {
  await page.goto("/organizations");
  await expect(page.getByRole("link", { name: "Northwind Logistics" })).toBeVisible();
  await signOut(page);
  await expect(signInForm(page)).toBeVisible();

  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/organizations", async (route) => {
    await held;
    await route.continue();
  });
  await signIn(page, USERS.bo);
  await expect(page.getByText("Loading…")).toBeVisible();
  await expect(page.getByText("Northwind Logistics")).toHaveCount(0);
  release();
  await expect(page.getByRole("link", { name: "Northwind Logistics" })).toBeVisible();
});
