import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-013: collapsible board columns, a personal view preference kept in the browser.

let seed: Seed;

test.beforeEach(async () => {
  seed = await seedProject("columns");
});

test.afterEach(async () => {
  await seed.cleanup();
});

const board = (page: Page, slug = seed.boardSlug) => page.goto(`/p/${seed.project.slug}/b/${slug}`);
const lane = (page: Page, name: string) => page.locator(`section[aria-label="${name}"]`);

test("a column collapses to a strip and expands again", async ({ page }) => {
  // TEST-TT-013-01 verifies REQ-TT-013-01.
  await seed.task("Write the plan", "Todo");
  await board(page);
  const collapse = page.getByRole("button", { name: "Collapse Todo" });
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("Write the plan")).toBeVisible();
  await collapse.click();
  await expect(page.getByText("Write the plan")).toHaveCount(0);
  await expect(lane(page, "Todo").getByRole("button", { name: "Add task to Todo" })).toHaveCount(0);
  const expand = page.getByRole("button", { name: "Expand Todo" });
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  await evidence(page, "column-collapsed");
  await expand.click();
  await expect(page.getByText("Write the plan")).toBeVisible();
});

test("a collapsed column still shows its name, count, done mark and limit warning", async ({ page }) => {
  // TEST-TT-013-02 verifies REQ-TT-013-02.
  await seed.task("Alpha task", "Todo");
  await seed.task("Beta task", "Todo");
  await seed.api.patch(`/api/columns/${seed.columns["Todo"]}`, { data: { wip_limit: 1 } });
  await board(page);
  await page.getByRole("button", { name: "Collapse Todo" }).click();
  await page.getByRole("button", { name: "Collapse Done" }).click();
  const todo = lane(page, "Todo");
  await expect(todo).toHaveAttribute("data-collapsed", "true");
  await expect(todo).toContainText("Todo");
  await expect(todo.getByTestId("lane-count")).toHaveText("2");
  await expect(todo.getByTestId("lane-count")).toHaveAttribute("data-over-limit", "true");
  await expect(lane(page, "Done").getByLabel("Done column")).toBeVisible();

  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?q=Alpha`);
  await expect(lane(page, "Todo").getByTestId("lane-count")).toHaveText("1 / 2");
});

test("a card dropped on a collapsed column moves there", async ({ page }) => {
  // TEST-TT-013-03 verifies REQ-TT-013-03.
  const id = await seed.task("Ship it", "Todo");
  await seed.task("Already in review", "Review");
  await board(page);
  await page.getByRole("button", { name: "Collapse Review" }).click();
  const card = page.getByText("Ship it", { exact: true });
  const from = (await card.boundingBox())!;
  const to = (await lane(page, "Review").boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 30, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 15 });
  await page.mouse.up();
  await expect
    .poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).column_id)
    .toBe(seed.columns["Review"]);
  await expect(lane(page, "Review")).toHaveAttribute("data-collapsed", "true");
  await expect(lane(page, "Review").getByTestId("lane-count")).toHaveText("2");
});

test("collapsed columns are remembered per board, in this browser only", async ({ page, browser }) => {
  // TEST-TT-013-04 verifies REQ-TT-013-04.
  const other = await (await seed.api.post(`/api/projects/${seed.project.id}/boards`, { data: { name: "Second" } })).json();
  await board(page);
  const writes: string[] = [];
  page.on("request", (r) => r.url().includes("/api/") && r.method() !== "GET" && writes.push(`${r.method()} ${r.url()}`));
  await page.getByRole("button", { name: "Collapse Todo" }).click();
  await page.getByRole("button", { name: "Expand Todo" }).click();
  await page.getByRole("button", { name: "Collapse Todo" }).click();
  expect(writes).toEqual([]);

  await page.reload();
  await expect(lane(page, "Todo")).toHaveAttribute("data-collapsed", "true");
  await board(page, other.slug);
  await expect(page.getByRole("button", { name: "Collapse Todo" })).toBeVisible();

  // Another person (another browser) sees every column expanded.
  const context = await browser.newContext();
  const them = await context.newPage();
  await them.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await expect(them.getByRole("button", { name: "Collapse Todo" })).toBeVisible();
  await context.close();
});

test("a broken stored value is ignored and the board still works", async ({ page }) => {
  // TEST-TT-013-04 verifies REQ-TT-013-04 (guarded storage).
  await page.addInitScript(() => {
    for (let i = 0; i < 5000; i++) localStorage.setItem(`tt.collapsed.${i}`, "{not json");
  });
  await seed.task("Still here", "Todo");
  await board(page);
  await expect(page.getByText("Still here")).toBeVisible();
  await page.getByRole("button", { name: "Collapse Todo" }).click();
  await expect(lane(page, "Todo")).toHaveAttribute("data-collapsed", "true");
});

test("the toggle works from the keyboard and keeps motion off when reduced", async ({ page }) => {
  // TEST-TT-013-05 verifies REQ-TT-013-05.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await board(page);
  await page.getByRole("button", { name: "Collapse Todo" }).focus();
  await page.keyboard.press("Enter");
  const expand = page.getByRole("button", { name: "Expand Todo" });
  await expect(expand).toBeFocused();
  const animation = await lane(page, "Todo").evaluate((el) => getComputedStyle(el).animationName);
  expect(animation).toBe("none");
  await page.keyboard.press(" ");
  await expect(page.getByRole("button", { name: "Collapse Todo" })).toBeFocused();
});
