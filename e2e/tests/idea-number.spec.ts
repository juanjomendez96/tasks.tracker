import { type BrowserContext, type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-063: every idea shows its number (#472), it can be copied, and ⌘K finds an idea by it.

let seed: Seed;
let id: number;
let taskId: number;
const title = `Numbered ${Math.random().toString(36).slice(2, 7)} idea`; // unique across workers and runs

test.beforeAll(async () => {
  seed = await seedProject("idea number");
  const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title } });
  expect(made.ok(), await made.text()).toBeTruthy();
  id = (await made.json()).id;
  const promoted = await seed.api.post("/api/ideas/" + id + "/promote", { data: {} });
  expect(promoted.ok(), await promoted.text()).toBeTruthy();
  taskId = (await promoted.json())[0].id;
});

test.afterAll(async () => {
  await seed.cleanup();
});

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

async function clipboard(context: BrowserContext) {
  const reader = await context.newPage();
  await reader.goto("/");
  const text = await reader.evaluate(() => navigator.clipboard.readText());
  await reader.close();
  return text;
}

async function openPalette(page: Page) {
  await expect(page.getByRole("button", { name: "Jump to…" })).toBeVisible();
  const palette = page.getByRole("dialog", { name: "Jump to" });
  await expect(async () => {
    if (!(await palette.isVisible())) await page.keyboard.press("ControlOrMeta+k");
    await expect(palette).toBeVisible({ timeout: 1000 });
  }).toPass();
  return palette;
}

test("a row, a card and the dialog show the idea's number, and the dialog copies it", async ({ page, context }) => {
  // TEST-TT-063-01 verifies REQ-TT-063-01
  await page.goto(`/p/${seed.project.slug}/ideas?tab=all`);
  const row = page.getByRole("listitem").filter({ hasText: title });
  await expect(row.getByTitle("Idea number")).toHaveText(`#${id}`);

  await page.goto(`/p/${seed.project.slug}/ideas?view=board`);
  const card = page.getByRole("button", { name: title, exact: true });
  await expect(card.getByTitle("Idea number")).toHaveText(`#${id}`);
  await evidence(page, "idea-number-board");

  // The link opens the dialog (TT-057), which shows the number with a copy button.
  await page.goto(`/p/${seed.project.slug}/ideas?idea=${id}`);
  const dialog = page.getByRole("dialog");
  const copy = dialog.getByRole("button", { name: `Idea number #${id}. Click to copy` });
  await expect(copy).toHaveText(`#${id}`);
  await evidence(page, "idea-number");
  await copy.click();
  await expect.poll(() => clipboard(context)).toBe(`#${id}`);
});

test("a task made from an idea links back to idea #id", async ({ page }) => {
  // TEST-TT-063-02 verifies REQ-TT-063-02
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  const link = page.getByRole("dialog").getByRole("link", { name: `idea #${id}` });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(new RegExp(`idea=${id}`));
  await expect(page.getByRole("dialog").getByRole("button", { name: `Idea number #${id}. Click to copy` })).toBeVisible();
});

test("⌘K finds an idea by #id and opens it", async ({ page }) => {
  // TEST-TT-063-04 verifies REQ-TT-063-03
  await page.goto("/");
  const palette = await openPalette(page);
  await palette.getByRole("combobox").fill(`#${id}`);
  const option = palette.getByRole("option", { name: new RegExp(title) });
  await expect(option).toContainText(`#${id}`);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/p/${seed.project.slug}/ideas\\?idea=${id}`));
  await expect(page.getByRole("dialog").getByRole("button", { name: `Idea number #${id}. Click to copy` })).toBeVisible();
});
