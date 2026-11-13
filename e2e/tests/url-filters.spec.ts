import { type Locator, type Page, expect, test } from "@playwright/test";
import { type Seed, seedProject } from "../helpers";

// TT-015: two filter changes made one right after the other are both kept in the URL.

let seed: Seed;
let second: string; // slug of the project's second board

test.beforeAll(async () => {
  seed = await seedProject("url-filters");
  second = (await (await seed.api.post(`/api/projects/${seed.project.id}/boards`, { data: { name: "Ops" } })).json()).slug;
  await seed.task("Tagged web", "Todo", { tags: ["web"], start_date: "2026-11-10", due_date: "2026-11-20" });
  await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "An idea", tags: ["theme"] } });
});

test.afterAll(async () => {
  await seed.cleanup();
});

/** Change several selects inside one tick, before React re-renders: what a fast person or a test does. */
async function changeTogether(page: Page, changes: [Locator, string][]) {
  const elements = await Promise.all(changes.map(([l]) => l.elementHandle()));
  await page.evaluate(
    ([els, values]) => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
      els.forEach((el, i) => {
        setValue.call(el, values[i]);
        el!.dispatchEvent(new Event("change", { bubbles: true }));
      });
    },
    [elements, changes.map(([, v]) => v)] as const,
  );
}

const query = (page: Page) => new URL(page.url()).searchParams;

test("roadmap: two quick changes are both kept, and a cleared filter stays cleared", async ({ page }) => {
  // TEST-TT-015-01 verifies REQ-TT-015-01 (roadmap).
  await page.goto(`/p/${seed.project.slug}/roadmap?board=${second}`);
  const board = page.getByRole("combobox", { name: "Board" });
  const tag = page.getByRole("combobox", { name: "Tag" });
  await expect(tag.locator('option[value="web"]')).toHaveCount(1);
  await changeTogether(page, [[board, ""], [tag, "web"]]);
  await expect.poll(() => query(page).get("tag")).toBe("web");
  expect(query(page).get("board")).toBeNull();
  await expect(board).toHaveValue("");
});

test("analytics: two quick changes are both kept", async ({ page }) => {
  // TEST-TT-015-01 verifies REQ-TT-015-01 (analytics).
  await page.goto(`/p/${seed.project.slug}/analytics`);
  const board = page.getByRole("combobox", { name: "Board" });
  const tag = page.getByRole("combobox", { name: "Tag" });
  await expect(tag.locator('option[value="web"]')).toHaveCount(1);
  await changeTogether(page, [[board, second], [tag, "web"]]);
  await expect.poll(() => query(page).get("tag")).toBe("web");
  expect(query(page).get("board")).toBe(second);
});

test("ideas: two quick changes are both kept", async ({ page }) => {
  // TEST-TT-015-01 verifies REQ-TT-015-01 (ideas).
  await page.goto(`/p/${seed.project.slug}/ideas`);
  const sort = page.getByLabel("Sort ideas");
  const tag = page.getByLabel("Filter by tag");
  await expect(tag.locator("option", { hasText: "theme" })).toHaveCount(1);
  await changeTogether(page, [[sort, "impact"], [tag, "theme"]]);
  await expect.poll(() => query(page).get("tag")).toBe("theme");
  expect(query(page).get("sort")).toBe("impact");
});

test("changing one filter keeps every other URL parameter", async ({ page }) => {
  // TEST-TT-015-02 verifies REQ-TT-015-02.
  await page.goto(`/p/${seed.project.slug}/roadmap?zoom=week&milestone=none`);
  const tag = page.getByRole("combobox", { name: "Tag" });
  await expect(tag.locator('option[value="web"]')).toHaveCount(1);
  await tag.selectOption("web");
  await expect.poll(() => query(page).get("tag")).toBe("web");
  expect(query(page).get("zoom")).toBe("week");
  expect(query(page).get("milestone")).toBe("none");
  await tag.selectOption("");
  await expect.poll(() => query(page).get("tag")).toBeNull();
  expect(query(page).get("zoom")).toBe("week");
});
