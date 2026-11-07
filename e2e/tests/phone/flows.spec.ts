import { type Locator, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../../auth";
import { type Seed, evidence, seedProject, sessionApi } from "../../helpers";
import { totpCode } from "../../totp";

// The daily flows on a phone (TT-052): sign in, add a task, capture an idea; and the globals.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("phone flows");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const fontSize = (l: Locator) => l.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("signing in with an authenticator code works on a phone", async ({ page }) => {
    // TEST-TT-052-09 verifies REQ-TT-052-09.
    const admin = await sessionApi();
    const person: Person = await createPerson(admin);
    try {
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
      expect(await fontSize(page.getByLabel("Username"))).toBeGreaterThanOrEqual(16); // no zoom on focus
      await page.getByLabel("Username").fill(person.username);
      await page.getByLabel("Password").fill(person.password);
      await evidence(page, "phone-sign-in");
      await page.getByRole("button", { name: "Continue" }).click();
      // The next 30 s step: the one the enrolment used is spent.
      await page.getByLabel("6-digit code").fill(totpCode(person.totpSecret, Date.now(), 1));
      await page.getByRole("button", { name: "Sign in" }).click();
      // TEST-TT-064-13 verifies REQ-TT-064-13: Home says there are no projects, without a button.
      await expect(page.getByText("You are not a member of any project yet.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Create a project" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "New personal task" })).toBeVisible();
    } finally {
      await retire(admin, person);
      await admin.dispose();
    }
  });
});

test("the viewport covers the screen with safe areas, and hover-only controls show on touch", async ({ page }) => {
  // TEST-TT-052-09 verifies REQ-TT-052-09.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
  const padding = await page.locator("#root").evaluate((el) => getComputedStyle(el).boxSizing);
  expect(padding).toBe("border-box");
  const options = page.getByRole("button", { name: "Column options for Backlog" });
  await expect(options).toBeVisible();
  expect(await options.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
});

test("a task is added to a column from the phone", async ({ page }) => {
  // TEST-TT-052-09 verifies REQ-TT-052-09.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await page.getByRole("button", { name: "Add task to Backlog" }).click();
  const input = page.getByPlaceholder("Task title, then Enter");
  expect(await fontSize(input)).toBeGreaterThanOrEqual(16);
  await input.fill("Buy a phone stand");
  await evidence(page, "phone-add-task");
  await input.press("Enter");
  await expect(page.getByRole("region", { name: "Backlog", exact: true }).getByText("Buy a phone stand")).toBeVisible();
});

test("an idea is captured from the phone", async ({ page }) => {
  // TEST-TT-052-09 verifies REQ-TT-052-09.
  await page.goto(`/p/${seed.project.slug}/ideas`);
  await page.getByRole("button", { name: "New idea" }).click();
  const create = page.getByRole("dialog", { name: "New idea" });
  const title = create.getByLabel("Title");
  expect(await fontSize(title)).toBeGreaterThanOrEqual(16);
  await title.fill("Voice notes for ideas");
  await create.getByRole("button", { name: "Create idea" }).click();
  const dialog = page.getByRole("dialog", { name: "Idea details" });
  await expect(dialog.getByRole("heading", { name: "Voice notes for ideas" })).toBeVisible();
  await evidence(page, "phone-new-idea");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Voice notes for ideas" })).toBeVisible();
});
