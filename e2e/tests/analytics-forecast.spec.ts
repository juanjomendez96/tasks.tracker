import { type Page, type Route, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-021: the Forecast card on the Dates tab and the 85 % date of each milestone.

let seed: Seed;
let launch: { id: number; name: string };
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

test.beforeAll(async () => {
  seed = await seedProject("forecast");
  launch = await (
    await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name: "Launch", target_date: day(3) } })
  ).json();
  await seed.task("Open one", "Todo", { milestone_id: launch.id });
  await seed.task("Open two", "Backlog");
  const done = await seed.task("Finished", "Todo");
  await seed.api.post(`/api/tasks/${done}/move`, { data: { column_id: seed.columns["Done"] } });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const dates = (page: Page, query = "") => page.goto(`/p/${seed.project.slug}/analytics?tab=dates${query}`);
const card = (page: Page) => page.getByRole("region", { name: "Forecast" });

/** A forecast with dates: tasks made through the API have no history on earlier days, so the
 * numbers with dates come from a stub of the same shape as the API's answer. */
const stub = (over: Record<string, unknown> = {}) => (route: Route) =>
  route.fulfill({
    json: {
      target: "open", remaining: 6, enough_history: true, history_start: day(-42), history_end: day(-1),
      history: Array(42).fill(1), history_done: 42, p50: day(5), p85: day(8), p95: day(11),
      beyond_horizon: false, by: null, by_count: null, runs: 10000, ...over,
    },
  });

test("the forecast card says when there is too little history, and its target lives in the URL", async ({ page }) => {
  // TEST-TT-021-11 verifies REQ-TT-021-11 (real API).
  await dates(page);
  await expect(card(page)).toContainText("Too little history");
  await expect(card(page)).toContainText("0 tasks done");
  await card(page).getByLabel("Forecast for").selectOption({ label: "Milestone Launch" });
  await expect(page).toHaveURL(new RegExp(`forecast=milestone%3A${launch.id}`));
  await card(page).getByRole("button", { name: /^1 open task/ }).click();
  const list = page.getByRole("region", { name: "Tasks behind this number" });
  await expect(list.getByText("Open one")).toBeVisible();
  await expect(list.getByText("Open two")).toHaveCount(0);
});

test("dates read as likely, with their confidence, and the horizon is said in words", async ({ page }) => {
  // TEST-TT-021-11 verifies REQ-TT-021-11 (wording, "how many by", horizon).
  await page.route("**/analytics/forecast?**", stub());
  await page.route("**/analytics/forecast/milestones?**", (route) =>
    route.fulfill({
      json: [{ milestone_id: launch.id, name: "Launch", target_date: day(3), remaining: 1, enough_history: true, p85: day(6), beyond_horizon: false, late: true }],
    }),
  );
  await dates(page);
  for (const percent of ["50 %", "85 %", "95 %"]) await expect(card(page)).toContainText(percent);
  await expect(card(page)).toContainText("Likely done by");
  await expect(card(page)).toContainText("42 tasks done");
  const row = page.getByRole("row", { name: /Launch/ });
  await expect(row).toContainText("Late");
  await evidence(page, "analytics-forecast");

  await page.unroute("**/analytics/forecast?**");
  await page.route("**/analytics/forecast?**", stub({ by: day(10), by_count: 3 }));
  await card(page).getByLabel("How many by").fill(day(10));
  await expect(page).toHaveURL(new RegExp(`by=${day(10)}`));
  await expect(card(page)).toContainText("at least 3 of 6");

  await page.unroute("**/analytics/forecast?**");
  await page.route("**/analytics/forecast?**", stub({ p85: null, p95: null, beyond_horizon: true }));
  await page.reload();
  await expect(card(page)).toContainText("not within two years");
});
