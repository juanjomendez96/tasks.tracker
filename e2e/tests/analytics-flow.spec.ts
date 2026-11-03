import { type Locator, type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-018: the Flow tab — time in each column, review, rework, cumulative flow, cycle scatter, age.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("analytics flow");
  const move = (id: number, column: string) => seed.api.post(`/api/tasks/${id}/move`, { data: { column_id: seed.columns[column] } });
  const through = await seed.task("Through review", "Backlog");
  for (const c of ["In Progress", "Review", "Done"]) await move(through, c);
  const bounced = await seed.task("Bounced", "Backlog");
  for (const c of ["In Progress", "Review", "In Progress", "Review", "Done"]) await move(bounced, c);
  const waiting = await seed.task("Waiting", "Backlog");
  await move(waiting, "Todo");
  await seed.task("Fresh", "Backlog");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const flowTab = (page: Page) => page.goto(`/p/${seed.project.slug}/analytics?tab=flow`);
const tile = (scope: Page | Locator, name: string) => scope.getByRole("button", { name: new RegExp(`^${name}`) });
const list = (page: Page) => page.getByRole("region", { name: "Tasks behind this number" });
const panel = (page: Page) => page.getByRole("tabpanel", { name: "Flow" });

test("the Flow tab shows time in each column, review and rework, and each number opens its tasks", async ({ page }) => {
  // TEST-TT-018-12 verifies REQ-TT-018-01 to REQ-TT-018-06 in the browser.
  await flowTab(page);
  const flow = panel(page);
  await expect(page.getByRole("tab", { name: "Flow" })).toHaveAttribute("aria-selected", "true");
  await expect(tile(flow, "Reviewed").locator("strong")).toHaveText("2");
  await expect(tile(flow, "Sent back").locator("strong")).toHaveText("1");
  await expect(tile(flow, "Rework rate").locator("strong")).toHaveText("50%");

  const table = flow.getByRole("table", { name: "Time in each column" });
  const row = (name: string) => table.getByRole("row", { name: new RegExp(`^${name}\\b`) });
  await row("Review").getByRole("button", { name: "2 tasks" }).click();
  await expect(list(page).getByRole("listitem")).toHaveCount(2);
  await row("Todo").getByRole("button", { name: "1 waiting" }).click();
  await expect(list(page).getByRole("listitem")).toHaveCount(1);
  await expect(list(page)).toContainText("Waiting");
  await tile(flow, "Sent back").click();
  await expect(list(page).getByRole("listitem")).toHaveCount(1);
  await expect(list(page)).toContainText("Review → In Progress");
  await evidence(page, "analytics-flow-tab");

  // The review column is picked on the page and kept in the URL.
  const picker = flow.getByLabel("Review column");
  await expect(picker).toHaveValue(String(seed.columns["Review"]));
  await picker.selectOption({ label: "In Progress" });
  await expect(page).toHaveURL(new RegExp(`review=${seed.columns["In Progress"]}`));
  await expect(tile(flow, "Reviewed")).toContainText("in In Progress"); // the new numbers, not the kept ones
  await expect(tile(flow, "Reviewed").locator("strong")).toHaveText("2");
  await tile(flow, "Reviewed").click();
  await expect(list(page).getByRole("heading")).toContainText("In Progress");
});

test("the flow charts are drawn without motion when asked, and a bar or a dot opens its tasks", async ({ page }) => {
  // TEST-TT-018-13 verifies REQ-TT-018-07, REQ-TT-018-08 and REQ-TT-018-09 in the browser.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await flowTab(page);
  for (const name of ["Cumulative flow", "Cycle time per task", "Age of open work"]) {
    const chart = page.getByRole("img", { name });
    await expect(chart).toHaveAttribute("data-ready", "true");
    await expect(chart).toHaveAttribute("data-animation", "off");
  }
  // Age: four bars, 0-7 days first; both open tasks are new.
  const age = page.getByRole("img", { name: "Age of open work" });
  await age.scrollIntoViewIfNeeded();
  const box = (await age.boundingBox())!;
  await page.mouse.click(box.x + 48 + (box.width - 64) * 0.125, box.y + box.height - 28 - 8);
  await expect(list(page).getByRole("listitem")).toHaveCount(2);

  // Scatter: both tasks finished today in seconds, so their dots sit at the bottom right.
  const scatter = page.getByRole("img", { name: "Cycle time per task" });
  await scatter.scrollIntoViewIfNeeded();
  const s = (await scatter.boundingBox())!;
  await page.mouse.click(s.x + s.width - 16 - 2, s.y + s.height - 28 - 2);
  await expect(page.getByRole("dialog")).toContainText(/Through review|Bounced/);
  await page.keyboard.press("Escape");
  await evidence(page, "analytics-flow-charts");
});
