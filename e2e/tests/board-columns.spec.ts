import { type Page, type Route, expect, test } from "@playwright/test";
import { createPerson, retire } from "../auth";
import { type Seed, evidence, seedProject, sessionApi } from "../helpers";

// TT-014: project admins customise a board's columns on the board itself.

let seed: Seed;

test.beforeEach(async () => {
  seed = await seedProject("board-columns");
});

test.afterEach(async () => {
  await seed.cleanup();
});

const board = (page: Page, slug = seed.boardSlug) => page.goto(`/p/${seed.project.slug}/b/${slug}`);
const columnsOf = async (slug = seed.boardSlug) =>
  ((await (await seed.api.get(`/api/projects/${seed.project.id}/boards/${slug}`)).json()) as {
    columns: { id: number; name: string; color: string | null; wip_limit: number | null; is_done: boolean }[];
  }).columns;
const patchesOf = (page: Page) => {
  const bodies: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().includes("/api/columns/") && bodies.push(r.postData() ?? ""));
  return bodies;
};
const options = async (page: Page, name: string) => {
  await page.getByRole("button", { name: `Column options for ${name}` }).click();
  return page.getByRole("dialog", { name: `Column ${name}`, exact: true });
};

test("an admin adds a column at the end of the board, also on an empty board", async ({ page }) => {
  // TEST-TT-014-01 verifies REQ-TT-014-01.
  await board(page);
  await page.getByRole("button", { name: "Add column" }).click();
  await page.getByLabel("New column name").fill("QA");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await columnsOf()).map((c) => c.name).at(-1)).toBe("QA");
  await expect(page.locator('section[aria-label="QA"]')).toBeVisible();

  // An empty name is not sent.
  await page.getByRole("button", { name: "Add column" }).click();
  await page.getByLabel("New column name").fill("   ");
  await page.keyboard.press("Enter");
  expect((await columnsOf()).length).toBe(6);

  const empty = await (await seed.api.post(`/api/projects/${seed.project.id}/boards`, { data: { name: "Empty" } })).json();
  for (const c of await columnsOf(empty.slug)) await seed.api.delete(`/api/columns/${c.id}`);
  await board(page, empty.slug);
  await page.getByRole("button", { name: "Add column" }).click();
  await page.getByLabel("New column name").fill("Inbox");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await columnsOf(empty.slug)).map((c) => c.name)).toEqual(["Inbox"]);
});

test("an admin renames a column in place; Escape cancels", async ({ page }) => {
  // TEST-TT-014-02 verifies REQ-TT-014-02.
  await board(page);
  await page.getByRole("button", { name: /^Name of Todo: Todo/ }).click();
  await page.getByLabel("Name of Todo").fill("Ready");
  await page.keyboard.press("Escape");
  expect((await columnsOf()).map((c) => c.name)).toContain("Todo");
  await page.getByRole("button", { name: /^Name of Todo: Todo/ }).click();
  await page.getByLabel("Name of Todo").fill("Ready");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await columnsOf()).map((c) => c.name)).toContain("Ready");
  await expect(page.locator('section[aria-label="Ready"]')).toBeVisible();
});

test("the column options save colour, WIP limit and done one field at a time", async ({ page }) => {
  // TEST-TT-014-03 verifies REQ-TT-014-03.
  await board(page);
  const patches = patchesOf(page);
  const dialog = await options(page, "Todo");
  await dialog.getByLabel("WIP limit").fill("3");
  await dialog.getByLabel("WIP limit").blur();
  await expect.poll(() => patches.length).toBe(1);
  await dialog.getByRole("button", { name: /^Colour of Todo: / }).first().click();
  await expect.poll(() => patches.length).toBe(2);
  await dialog.getByLabel("Counts as done").check();
  await expect.poll(() => patches.length).toBe(3);
  expect(patches.map((p) => Object.keys(JSON.parse(p)))).toEqual([["wip_limit"], ["color"], ["is_done"]]);
  await evidence(page, "column-options");
  const todo = (await columnsOf()).find((c) => c.name === "Todo")!;
  expect(todo.wip_limit).toBe(3);
  expect(todo.color).not.toBeNull();
  expect(todo.is_done).toBe(true);

  // Clear it once the board shows the saved limit: the dialog compares with the board's copy, which
  // can lag behind the API on a busy machine (TT-039: files run in parallel).
  await expect(page.locator('section[aria-label="Todo"]')).toContainText("(limit 3)");
  await dialog.getByLabel("WIP limit").fill("");
  await dialog.getByLabel("WIP limit").blur();
  await expect.poll(async () => (await columnsOf()).find((c) => c.name === "Todo")!.wip_limit).toBeNull();
});

test("clearing the WIP limit right after setting it is saved, before the board refetches", async ({ page }) => {
  // TEST-TT-044-01 verifies REQ-TT-044-01.
  await board(page);
  const dialog = await options(page, "Todo");
  // From here on the board's refetches are held, as on a busy machine: the dialog's copy stays stale.
  const held: Route[] = [];
  let holding = true;
  await page.route(new RegExp(`/api/projects/[^/]+/boards/${seed.boardSlug}$`), (route) =>
    holding && route.request().method() === "GET" ? held.push(route) : route.continue(),
  );
  const patches = patchesOf(page);
  const wip = dialog.getByLabel("WIP limit");

  await wip.fill("3");
  await wip.blur();
  await expect.poll(async () => (await columnsOf()).find((c) => c.name === "Todo")!.wip_limit).toBe(3);
  await wip.fill("");
  await wip.blur();
  await expect.poll(() => patches.map((p) => JSON.parse(p))).toEqual([{ wip_limit: 3 }, { wip_limit: null }]);
  await expect.poll(async () => (await columnsOf()).find((c) => c.name === "Todo")!.wip_limit).toBeNull();
  await wip.focus();
  await wip.blur(); // unchanged: nothing more is sent

  holding = false;
  expect(held.length).toBeGreaterThan(0); // the board did try to refetch meanwhile
  for (const route of held) await route.continue();
  await expect(page.locator('section[aria-label="Todo"]')).not.toContainText("(limit");
  expect(patches).toHaveLength(2);
  await evidence(page, "column-wip-cleared");
});

test("move left and right swap a column with its neighbour", async ({ page }) => {
  // TEST-TT-014-04 verifies REQ-TT-014-04.
  await board(page);
  let dialog = await options(page, "Backlog");
  await expect(dialog.getByRole("button", { name: "Move left" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Move right" }).click();
  await expect.poll(async () => (await columnsOf()).map((c) => c.name).slice(0, 2)).toEqual(["Todo", "Backlog"]);
  await page.keyboard.press("Escape");
  dialog = await options(page, "Done");
  await expect(dialog.getByRole("button", { name: "Move right" })).toBeDisabled();
});

test("deleting a column asks first and moves its tasks", async ({ page }) => {
  // TEST-TT-014-05 verifies REQ-TT-014-05.
  const id = await seed.task("Keep me", "Review");
  await board(page);
  const deletes: string[] = [];
  page.on("request", (r) => r.method() === "DELETE" && deletes.push(r.url()));
  let dialog = await options(page, "Review");
  await dialog.getByRole("button", { name: "Delete column" }).click();
  let confirm = page.getByRole("dialog", { name: "Delete the column Review?" });
  await confirm.getByRole("button", { name: "Cancel" }).click();
  expect(deletes).toEqual([]);
  await dialog.getByRole("button", { name: "Delete column" }).click();
  confirm = page.getByRole("dialog", { name: "Delete the column Review?" });
  await confirm.getByLabel("Move its tasks to").selectOption({ label: "Done" });
  await expect(confirm).toContainText("It holds 1 task. No task is deleted.");
  await confirm.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished))); // let it pop in
  await evidence(page, "column-delete");
  await confirm.getByRole("button", { name: "Delete column" }).click();
  await expect.poll(async () => (await columnsOf()).map((c) => c.name)).not.toContain("Review");
  expect((await (await seed.api.get(`/api/tasks/${id}`)).json()).column_id).toBe(seed.columns["Done"]);
});

test("people who are not project admins see no column editing controls", async ({ browser }) => {
  // TEST-TT-014-06 verifies REQ-TT-014-06.
  const admin = await sessionApi();
  const editor = await createPerson(admin);
  try {
    await seed.api.post(`/api/projects/${seed.project.id}/members`, { data: { username: editor.username, role: "editor" } });
    const context = await browser.newContext({ storageState: editor.storageState });
    const page = await context.newPage();
    await board(page);
    await expect(page.locator('section[aria-label="Todo"]')).toBeVisible();
    await expect(page.getByRole("button", { name: "Add column" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Column options for / })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Name of / })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^Column settings for / })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Collapse Todo" })).toBeVisible();
    await context.close();
  } finally {
    await retire(admin, editor);
    await admin.dispose();
  }
});

test("other open views of the board see column changes live", async ({ page, browser }) => {
  // TEST-TT-014-07 verifies REQ-TT-014-07.
  const context = await browser.newContext();
  const other = await context.newPage();
  await board(other);
  await expect(other.locator('section[aria-label="Todo"]')).toBeVisible();
  await board(page);
  await page.getByRole("button", { name: /^Name of Todo: Todo/ }).click();
  await page.getByLabel("Name of Todo").fill("Up next");
  await page.keyboard.press("Enter");
  await expect(other.locator('section[aria-label="Up next"]')).toBeVisible({ timeout: 5000 });
  await context.close();
});
