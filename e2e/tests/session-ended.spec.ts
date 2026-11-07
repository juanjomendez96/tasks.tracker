import { type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, seedProject, sessionApi } from "../helpers";

// An ended session goes straight to the sign-in page with a reason (TT-053).

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("session ended");
  await seed.task("A card before the session ends", "Backlog");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const NOTICE = "Your session ended. Sign in again.";
const signInHeading = (page: Page) => page.getByRole("heading", { name: "Sign in" });

/** Every refused request's URL, in order, so a retried one shows up twice. */
function refused(page: Page): string[] {
  const urls: string[] = [];
  page.on("response", (r) => {
    if (r.status() === 401) urls.push(`${r.request().method()} ${r.url()}`);
  });
  return urls;
}

test("a refused request shows the sign-in page at once with a notice, without retrying", async ({ page }) => {
  // TEST-TT-053-01 verifies REQ-TT-053-01.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await expect(page.getByText("A card before the session ends")).toBeVisible();
  const urls = refused(page);

  // The session cookie is gone (as if it expired); the next page asks the API for its data.
  await page.context().clearCookies();
  const started = Date.now();
  await page.getByRole("link", { name: "Ideas", exact: true }).click();
  await expect(signInHeading(page)).toBeVisible({ timeout: 2_000 });
  await expect(page.getByRole("status").filter({ hasText: NOTICE })).toBeVisible();
  expect(Date.now() - started).toBeLessThan(2_000);
  await evidence(page, "session-ended-sign-in");

  await page.waitForTimeout(1_500); // a retry would come within this time
  expect(urls.length).toBeGreaterThan(0);
  expect(new Set(urls).size).toBe(urls.length); // no request was sent twice
});

test("a refused edit also shows the sign-in page with the notice", async ({ page }) => {
  // TEST-TT-053-01 verifies REQ-TT-053-01.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await page.getByRole("button", { name: "Add task to Backlog" }).click();
  await page.getByPlaceholder("Task title, then Enter").fill("Written after the session ended");
  await page.context().clearCookies();
  await page.getByPlaceholder("Task title, then Enter").press("Enter");
  await expect(signInHeading(page)).toBeVisible({ timeout: 2_000 });
  await expect(page.getByRole("status").filter({ hasText: NOTICE })).toBeVisible();
});

test.describe("without an ended session", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("a first visit and a sign-out show the sign-in page without the notice", async ({ page, browser }) => {
    // TEST-TT-053-02 verifies REQ-TT-053-02.
    await page.goto("/");
    await expect(signInHeading(page)).toBeVisible();
    await expect(page.getByText(NOTICE)).toHaveCount(0);

    const admin = await sessionApi();
    const person: Person = await createPerson(admin);
    const context = await browser.newContext({ storageState: person.storageState });
    try {
      const own = await context.newPage();
      await own.goto("/");
      await own.getByRole("button", { name: `Account and theme: ${person.username}` }).click();
      await own.getByRole("menuitem", { name: "Sign out" }).click();
      await expect(signInHeading(own)).toBeVisible();
      await own.waitForTimeout(500);
      await expect(own.getByText(NOTICE)).toHaveCount(0);
    } finally {
      await context.close();
      await retire(admin, person);
      await admin.dispose();
    }
  });
});

/** Answers /api/auth/me as the server does, but with the session ending `ms` from now. */
async function sessionEndsIn(page: Page, ms: number) {
  await page.route("**/api/auth/me", async (route) => {
    const response = await route.fetch();
    const me = await response.json();
    await route.fulfill({ response, json: { ...me, session_expires_at: new Date(Date.now() + ms).toISOString() } });
  });
}

test("the app warns five minutes before the session ends", async ({ page }) => {
  // TEST-TT-053-04 verifies REQ-TT-053-03.
  await sessionEndsIn(page, 4 * 60_000);
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const warning = page.getByRole("status").filter({ hasText: /Your session ends at \d{1,2}:\d{2}/ });
  await expect(warning).toBeVisible();
  await evidence(page, "session-ending-warning");
  await warning.getByRole("button", { name: "Dismiss" }).click();
  await expect(warning).toHaveCount(0);
});

test("no warning while the session has hours left", async ({ page }) => {
  // TEST-TT-053-04 verifies REQ-TT-053-03.
  await sessionEndsIn(page, 12 * 3_600_000);
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await expect(page.getByText("A card before the session ends")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByText(/Your session ends at/)).toHaveCount(0);
});
