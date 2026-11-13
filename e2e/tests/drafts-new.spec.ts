import { type Page, expect, test } from "@playwright/test";
import { createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-072: the New idea and New personal task dialogs keep a draft; the My tasks row shows a marker; deleting
// an item removes its drafts; Sign out deletes the person's drafts, a session that merely ends keeps them.

let seed: Seed;
test.beforeAll(async () => {
  seed = await seedProject("drafts new");
});
test.afterAll(async () => {
  await seed.cleanup();
});

const stored = (page: Page, username = runAccount().username) =>
  page.evaluate((user) => JSON.parse(localStorage.getItem(`tt.drafts.${user}`) ?? "{}"), username);

test("TEST-TT-072-11 a half-typed new idea survives closing and a reload, and is cleared when the idea is made", async ({ page }) => {
  // TEST-TT-072-11 verifies REQ-TT-072-11.
  await page.goto(`/p/${seed.project.slug}/ideas`);
  await page.getByRole("button", { name: "New idea" }).click();
  const dialog = page.getByRole("dialog", { name: "New idea" });
  await dialog.getByLabel("Title").fill("A thought about the sync");
  await expect(dialog.getByRole("status")).toHaveText("Draft — not saved");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);

  await page.reload();
  await page.getByRole("button", { name: "New idea" }).click();
  await expect(dialog.getByLabel("Title")).toHaveValue("A thought about the sync");
  await expect(dialog.getByRole("status")).toHaveText("Draft — not saved");
  await evidence(page, "draft-new-idea");

  await dialog.getByRole("button", { name: "Discard draft" }).click();
  await expect(dialog.getByLabel("Title")).toHaveValue("");
  expect(await stored(page)).toEqual({});

  await dialog.getByLabel("Title").fill("A made idea");
  await dialog.getByRole("button", { name: "Create idea" }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "A made idea" })).toBeVisible();
  expect(await stored(page)).toEqual({});
});

test("TEST-TT-072-11 a half-typed personal task on Home is kept too", async ({ page }) => {
  // TEST-TT-072-11 verifies REQ-TT-072-11.
  await page.goto("/");
  await page.getByRole("button", { name: "New personal task" }).click();
  const dialog = page.getByRole("dialog", { name: "New personal task" });
  await dialog.getByLabel("Title").fill("Renew the passport");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(Object.keys(await stored(page))).toEqual(["new:task"]);

  await page.reload();
  await page.getByRole("button", { name: "New personal task" }).click();
  await expect(dialog.getByLabel("Title")).toHaveValue("Renew the passport");
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await stored(page)).toEqual({});
});

test("TEST-TT-072-10 a My tasks row shows the draft marker", async ({ page }) => {
  // TEST-TT-072-10 verifies REQ-TT-072-10.
  const id = await seed.task("A task I own", "Todo", { assignee_id: runAccount().id });
  await page.goto(`/?task=${id}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Description. Click to edit" }).click();
  await dialog.getByRole("textbox", { name: "Description" }).fill("Typed on Home");
  await dialog.getByRole("button", { name: "Close" }).first().click();
  const row = page.getByRole("button", { name: /^Open .* A task I own$/ });
  await expect(row.getByLabel("You have an unsaved draft")).toBeVisible();
});

test("TEST-TT-072-14 deleting a task removes its drafts", async ({ page }) => {
  // TEST-TT-072-14 verifies REQ-TT-072-14.
  const id = await seed.task("A task to delete", "Todo");
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${id}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Description. Click to edit" }).click();
  await dialog.getByRole("textbox", { name: "Description" }).fill("Soon gone");
  await dialog.getByRole("region", { name: "Comments" }).getByLabel("Write a comment").fill("Gone too");
  expect(Object.keys(await stored(page)).sort()).toEqual([`task:${id}:comment`, `task:${id}:description`]);
  await dialog.getByRole("button", { name: "Delete task" }).click();
  await page.getByRole("dialog", { name: /^Delete / }).getByRole("button", { name: "Delete task" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await stored(page)).toEqual({});
});

test("TEST-TT-072-14 deleting an idea removes its drafts", async ({ page }) => {
  // TEST-TT-072-14 verifies REQ-TT-072-14.
  const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "An idea to delete" } });
  const id = (await made.json()).id as number;
  await page.goto(`/p/${seed.project.slug}/ideas?idea=${id}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Problem. Click to edit" }).click();
  await dialog.getByRole("textbox", { name: "Problem" }).fill("Soon gone");
  await dialog.getByRole("button", { name: /^Title: / }).click();
  await dialog.getByRole("textbox", { name: "Title" }).fill("A renamed idea");
  expect(Object.keys(await stored(page)).sort()).toEqual([`idea:${id}:problem`, `idea:${id}:title`]);
  await dialog.getByRole("button", { name: "Delete idea" }).click();
  await page.getByRole("dialog", { name: /^Delete / }).getByRole("button", { name: /^Delete/ }).click();
  await expect(dialog).toHaveCount(0);
  expect(await stored(page)).toEqual({});
});

test.describe("sign-out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("TEST-TT-072-19 Sign out deletes the person's drafts; a session that ends keeps them", async ({ browser }) => {
    // TEST-TT-072-19 verifies REQ-TT-072-19.
    const admin = await sessionApi();
    const ana = await createPerson(admin);
    const bo = await createPerson(admin);
    try {
      const put = (page: Page, user: string, text: string) =>
        page.evaluate(
          ([u, t]) =>
            localStorage.setItem(`tt.drafts.${u}`, JSON.stringify({ "task:1:description": { text: t, base: "", at: Date.now() } })),
          [user, text],
        );

      // Ana signs out: her drafts go, Bo's (same browser profile) stay.
      const context = await browser.newContext({ storageState: ana.storageState });
      const page = await context.newPage();
      await page.goto("/");
      await put(page, ana.username, "Ana's unsent words");
      await put(page, bo.username, "Bo's unsent words");
      await page.getByRole("button", { name: `Account and theme: ${ana.username}` }).click();
      await page.getByRole("menuitem", { name: "Sign out" }).click();
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
      expect(await stored(page, ana.username)).toEqual({});
      expect((await stored(page, bo.username))["task:1:description"].text).toBe("Bo's unsent words");
      await context.close();

      // Bo's session ends (the cookie is gone): the sign-in page shows and his drafts are still there.
      const other = await browser.newContext({ storageState: bo.storageState });
      const second = await other.newPage();
      await second.goto("/");
      await put(second, bo.username, "Bo's unsent words");
      await other.clearCookies();
      await second.reload();
      await expect(second.getByRole("heading", { name: "Sign in" })).toBeVisible();
      expect((await stored(second, bo.username))["task:1:description"].text).toBe("Bo's unsent words");
      await other.close();
    } finally {
      await retire(admin, ana, bo);
      await admin.dispose();
    }
  });
});
