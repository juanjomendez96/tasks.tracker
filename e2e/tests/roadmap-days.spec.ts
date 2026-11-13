import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-028: a Days zoom, where close milestones and dates stand apart.

const DAY = 86_400_000;
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const now = new Date();
const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const labelOf = (day: number) => {
  const d = new Date(day * DAY);
  return d.getUTCDate() === 1 ? `1 ${MONTHS[d.getUTCMonth()]}` : `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
};

let seed: Seed;
const ids: Record<string, number> = {};

test.beforeAll(async () => {
  seed = await seedProject("roadmap days");
  for (const [name, days] of [["m1", 3], ["m2", 4]] as const)
    await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name, target_date: isoIn(days) } });
  await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name: "m0", target_date: nextMonth } });
  ids.mover = await seed.task("Move me a day", "Todo", { start_date: isoIn(1), due_date: isoIn(3) });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const open = async (page: Page, query = "") => {
  await page.goto(`/p/${seed.project.slug}/roadmap${query}`);
  await expect(page.getByTestId("timeline")).toHaveAttribute("data-bars", /^[1-9]/);
  await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
};

test("the Days zoom gives every day a column and a label, and close milestones stand apart", async ({ page }) => {
  // TEST-TT-028-01 verifies REQ-TT-028-01.
  await open(page);
  await page.getByRole("button", { name: "Days" }).click();
  await expect(page).toHaveURL(/zoom=day/);
  const timeline = page.getByTestId("timeline");
  await expect(timeline).toHaveAttribute("data-px-per-day", "40");
  await page.reload();
  await expect(page.getByRole("button", { name: "Days" })).toHaveAttribute("aria-pressed", "true");
  await expect(timeline).toHaveAttribute("data-px-per-day", "40");

  // every day in view is labelled (TT-073: the page holds the days around the view), the 1st of a month
  // names the month (the m0 milestone puts one in the range)
  const first = Number(await timeline.getAttribute("data-start-day"));
  const scroller = page.getByLabel("Scrollable roadmap");
  const left = await scroller.evaluate((el) => el.scrollLeft);
  const width = (await timeline.locator("canvas").first().boundingBox())!.width;
  const inView = Array.from({ length: Math.floor(width / 40) - 1 }, (_, i) => first + Math.ceil(left / 40) + i);
  for (const day of [...inView, dayNumber(isoIn(1))])
    await expect(page.locator(`[data-day-label="${day}"]`)).toHaveText(labelOf(day));
  const firstOfMonth = dayNumber(nextMonth);
  await scroller.evaluate((el, x) => (el.scrollLeft = x), (firstOfMonth - first) * 40 - 100);
  await expect(page.locator(`[data-day-label="${firstOfMonth}"]`)).toHaveText(/^1 [A-Z][a-z]{2}$/);

  // milestones a day apart are a day's width apart
  await page.getByRole("button", { name: "Today", exact: true }).click();
  const m1 = (await page.getByRole("button", { name: /^m1,/ }).boundingBox())!;
  const m2 = (await page.getByRole("button", { name: /^m2,/ }).boundingBox())!;
  expect(m2.x - m1.x).toBeGreaterThanOrEqual(39);
  await page.waitForTimeout(300);
  await evidence(page, "roadmap-days-zoom");
});

test("at Days, dragging a bar by one day's width moves its dates by one day", async ({ page }) => {
  // TEST-TT-028-02 verifies REQ-TT-028-02.
  await open(page, "?zoom=day");
  const timeline = page.getByTestId("timeline");
  const box = (await timeline.boundingBox())!;
  const first = Number(await timeline.getAttribute("data-start-day"));
  const rail = page.locator(`button[data-task-id="${ids.mover}"]`);
  const x0 = box.x + (dayNumber((await rail.getAttribute("data-start"))!) - first) * 40;
  const x1 = box.x + (dayNumber((await rail.getAttribute("data-end"))!) + 1 - first) * 40;
  const y = box.y + Number(await rail.getAttribute("data-row")) * 28 + 14;
  const bodies: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().endsWith(`/api/tasks/${ids.mover}`) && bodies.push(r.postData() ?? ""));
  const from = { x: (x0 + x1) / 2, y };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(from.x + (41 * i) / 8, from.y);
  await page.mouse.up();
  const stored = async () => (await (await seed.api.get(`/api/tasks/${ids.mover}`)).json()) as { start_date: string; due_date: string };
  await expect.poll(async () => (await stored()).due_date).toBe(isoIn(4));
  expect(await stored()).toMatchObject({ start_date: isoIn(2), due_date: isoIn(4) });
  expect(bodies.map((b) => JSON.parse(b))).toEqual([{ start_date: isoIn(2), due_date: isoIn(4) }]);
});

// TEST-TT-028-03 (pixel ratio 1 for a huge canvas) is superseded by TEST-TT-073-07 in roadmap-range.spec.ts:
// the canvas is now the size of the view, always at the screen's ratio.
