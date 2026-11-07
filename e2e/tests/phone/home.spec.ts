import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../../helpers";

// TT-064, TT-065, TT-066, TT-068: Home on a phone, one block under the other (TT-052), the strip
// scrolling inside itself and never the page; the cards come after My tasks, My projects last.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("phone glance");
  const today = new Date().toISOString().slice(0, 10);
  await seed.task("Call the printer", "Todo", { assignee_id: runAccount().id, due_date: today });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const box = async (page: Page, name: string) => {
  const b = await page.getByRole("region", { name }).boundingBox();
  if (!b) throw new Error(`${name} is not on screen`);
  return b;
};

test("Home's blocks stack in one column on a phone, without scrolling sideways", async ({ page }) => {
  // TEST-TT-064-14 verifies REQ-TT-064-14; TEST-TT-065-09 verifies REQ-TT-065-09; TEST-TT-066-04 verifies REQ-TT-066-04;
  // TEST-TT-068-02 verifies REQ-TT-068-02; TEST-TT-068-04 verifies REQ-TT-068-04 (44px group headings).
  await page.goto("/");
  await expect(page.getByRole("button", { name: /^Open \S+ Call the printer$/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "My projects" }).getByRole("link", { name: new RegExp(seed.project.name) })).toBeVisible();
  const order = ["Needs attention", "My tasks", "My numbers", "Ideas and Claude", "Recent activity", "My projects"];
  const boxes = [];
  for (const name of order) boxes.push(await box(page, name));
  for (let i = 1; i < boxes.length; i++) {
    expect(boxes[i].y).toBeGreaterThanOrEqual(boxes[i - 1].y + boxes[i - 1].height - 1);
    expect(Math.abs(boxes[i].x - boxes[1].x)).toBeLessThan(2);
  }
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  // The strip is wider than the screen and scrolls inside itself.
  const strip = page.getByRole("region", { name: "Needs attention" }).getByRole("list");
  expect(await strip.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await strip.evaluate((el) => el.scrollBy({ left: 400 }));
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await strip.evaluate((el) => el.scrollTo({ left: 0 }));
  // One Filters button opens the sheet.
  await page.getByRole("region", { name: "My tasks" }).getByRole("button", { name: "Filters" }).click();
  await expect(page.getByRole("dialog", { name: "Filters" }).getByLabel("Search tasks")).toBeVisible();
  await page.keyboard.press("Escape");
  // A group heading folds its group, with a target a thumb can hit.
  const heading = page.getByRole("region", { name: "My tasks" }).getByRole("button", { name: /› .* · \d+$/ }).first();
  expect((await heading.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await evidence(page, "phone-home-cards");
});
