import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../../helpers";

// TT-064: Home on a phone, one block under the other (TT-052).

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

test("Home's blocks stack in one column on a phone", async ({ page }) => {
  // TEST-TT-064-14 verifies REQ-TT-064-14.
  await page.goto("/");
  await expect(page.getByRole("button", { name: /^Open \S+ Call the printer$/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "My projects" }).getByRole("link", { name: new RegExp(seed.project.name) })).toBeVisible();
  const todo = await box(page, "To do");
  const projects = await box(page, "My projects");
  const recent = await box(page, "Recent activity");
  expect(projects.y).toBeGreaterThanOrEqual(todo.y + todo.height - 1);
  expect(recent.y).toBeGreaterThanOrEqual(projects.y + projects.height - 1);
  for (const b of [projects, recent]) expect(Math.abs(b.x - todo.x)).toBeLessThan(2);
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await evidence(page, "phone-home");
});
