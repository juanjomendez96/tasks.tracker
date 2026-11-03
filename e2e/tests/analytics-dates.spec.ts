import { type Locator, type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-017: Analytics tabs (Overview, Dates), completed work, dates and milestones.

let seed: Seed;
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

test.beforeAll(async () => {
  seed = await seedProject("analytics dates");
  const launch = await (
    await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name: "Launch", target_date: day(3) } })
  ).json();
  await seed.task("Ship it", "Todo", { due_date: day(2), milestone_id: launch.id, tags: ["web"] });
  const late = await seed.task("Late one", "Todo", { start_date: day(-5), due_date: day(-3) });
  const onTime = await seed.task("On time one", "Todo", { due_date: day(5) });
  for (const id of [late, onTime]) await seed.api.post(`/api/tasks/${id}/move`, { data: { column_id: seed.columns["Done"] } });
  await seed.task("Overdue old", "Backlog", { due_date: day(-10) });
  await seed.task("No date", "Backlog");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const analytics = (page: Page, query = "") => page.goto(`/p/${seed.project.slug}/analytics${query}`);
const tile = (scope: Page | Locator, name: string) => scope.getByRole("button", { name: new RegExp(`^${name}`) });
const list = (page: Page) => page.getByRole("region", { name: "Tasks behind this number" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Analytics views" }).getByRole("tab", { name });

test("Overview and Dates tabs live in the URL and keep the filters", async ({ page }) => {
  // TEST-TT-017-01 verifies REQ-TT-017-01 (and the 180/365 periods of REQ-TT-017-02 in the page).
  await analytics(page, "?period=90&tag=web");
  await expect(tab(page, "Overview")).toHaveAttribute("aria-selected", "true");
  await tab(page, "Dates").click();
  await expect(page).toHaveURL(/tab=dates/);
  await expect(page).toHaveURL(/period=90/);
  await expect(page).toHaveURL(/tag=web/);
  await expect(page.getByRole("combobox", { name: "Tag" })).toHaveValue("web");
  await page.reload();
  await expect(tab(page, "Dates")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "Dates" })).toBeVisible();
  await page.getByRole("button", { name: "365 days" }).click();
  await expect(page).toHaveURL(/period=365/);
  await expect(page).toHaveURL(/tab=dates/);
  await expect(page.getByRole("button", { name: "180 days" })).toBeVisible();
  await analytics(page, "?tab=nope");
  await expect(tab(page, "Overview")).toHaveAttribute("aria-selected", "true");
});

test("the new numbers match the API and each opens the tasks behind it", async ({ page }) => {
  // TEST-TT-017-13 verifies REQ-TT-017-13.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await analytics(page);
  const tz = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const kpis = await (await seed.api.get(`/api/projects/${seed.project.id}/analytics?tz=${tz}`)).json();
  expect(kpis.completion).toEqual({ rate: 40, done: 2, created: 5 });
  await expect(tile(page, "Completion rate").locator("strong")).toHaveText("40%");

  for (const name of ["Done by", "Lead time per week"]) {
    await expect(page.getByRole("img", { name })).toHaveAttribute("data-ready", "true");
    await expect(page.getByRole("img", { name })).toHaveAttribute("data-animation", "off");
  }
  await page.getByRole("group", { name: "Group done tasks by" }).getByRole("button", { name: "Priority" }).click();
  await expect(page.getByRole("group", { name: "Group done tasks by" }).getByRole("button", { name: "Priority" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("group", { name: "Group done tasks by" }).getByRole("button", { name: "Board" }).click();
  const chart = page.getByRole("img", { name: "Done by" });
  await chart.scrollIntoViewIfNeeded();
  const box = (await chart.boundingBox())!;
  await page.mouse.click(box.x + 120, box.y + box.height / 2); // the only bar: this board
  await expect(list(page).getByRole("listitem")).toHaveCount(2);
  await evidence(page, "analytics-overview-done-by");

  await tab(page, "Dates").click();
  const panel = page.getByRole("tabpanel", { name: "Dates" });
  await expect(tile(panel, "On time").locator("strong")).toHaveText("1");
  await expect(tile(panel, "Late").locator("strong")).toHaveText("1");
  await expect(tile(panel, "Due in 7 days").locator("strong")).toHaveText("1");
  await expect(tile(panel, "No due date").locator("strong")).toHaveText("1");
  await expect(tile(panel, "Overdue 8–30 days").locator("strong")).toHaveText("1");
  await tile(panel, "Late").click();
  await expect(list(page).getByRole("listitem")).toHaveCount(1);
  await expect(list(page)).toContainText("Late one");

  const row = panel.getByRole("row", { name: /Launch/ });
  await expect(row).toContainText("0 / 1");
  await expect(row).toContainText("At risk");
  await row.getByRole("button", { name: "Tasks of Launch" }).click();
  await expect(list(page).getByRole("listitem")).toHaveCount(1);
  await expect(list(page)).toContainText("Ship it");
  await evidence(page, "analytics-dates-tab");
});
