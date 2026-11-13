import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-037: at every zoom the roadmap fills its box; a short range stretches the scale. Since TT-073 the
// range is the data's (today to 6 days ahead here), so Weeks always stretches and Days always scrolls.

const DAY = 86_400_000;
const RAIL = 232;
const BASE: Record<string, number> = { day: 40, week: 16, month: 6, quarter: 2.4 };
const ZOOMS = ["day", "week", "month", "quarter"];
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

let seed: Seed;
let ship: number;

test.beforeAll(async () => {
  seed = await seedProject("roadmap fill");
  for (const [name, days] of [["v1", 3], ["v2", 6]] as const)
    await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name, target_date: isoIn(days) } });
  await seed.task("Design", "Todo", { start_date: isoIn(0), due_date: isoIn(2) });
  ship = await seed.task("Ship", "Todo", { start_date: isoIn(1), due_date: isoIn(5) });
});

test.afterAll(async () => {
  await seed.cleanup();
});

async function open(page: Page, zoom: string) {
  await page.goto(`/p/${seed.project.slug}/roadmap?zoom=${zoom}`);
  await expect(page.getByTestId("timeline")).toHaveAttribute("data-bars", /^[1-9]/);
  await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
}

/** The box, the timeline beside the rail and the canvas, in CSS pixels. */
async function measure(page: Page) {
  const timeline = page.getByTestId("timeline");
  const box = await page.getByLabel("Scrollable roadmap").evaluate((el) => ({ client: el.clientWidth, scroll: el.scrollWidth }));
  const plot = (await timeline.boundingBox())!;
  const canvas = (await timeline.locator("canvas").first().boundingBox())!;
  return {
    area: box.client - RAIL,
    scrolls: box.scroll > box.client,
    plot,
    canvas: canvas.width,
    ppd: Number(await timeline.getAttribute("data-px-per-day")),
    first: Number(await timeline.getAttribute("data-start-day")),
  };
}

/** The plot reaches the box's right edge (no blank band) and the canvas is as wide as what is in view (TT-073). */
async function expectFilled(page: Page, what: string) {
  await expect.poll(async () => {
    const m = await measure(page);
    return m.plot.width >= m.area - 1 && Math.abs(m.canvas - Math.min(m.plot.width, m.area)) <= 1;
  }, { message: what }).toBe(true);
}

// One test per zoom, so a loaded machine never runs several page loads against one test's timeout (the
// old loop of 16 loads in one test timed out under parallel hook runs).
for (const zoom of ZOOMS)
  test(`the plot fills its box at ${zoom} zoom`, async ({ page }) => {
    // TEST-TT-037-01 verifies REQ-TT-037-01.
    await open(page, zoom);
    await expectFilled(page, zoom);
  });

test("a short range stretches at Weeks, Months and Quarters; one wider than the box keeps its scale and scrolls", async ({ page }) => {
  // TEST-TT-037-02 verifies REQ-TT-037-02. The seeded range (today to 6 days ahead) decides each case, never
  // what is measured: Days spans 3 weeks (840 px), wider than the 1440 px window's box (about 600 px);
  // Weeks at most 4 weeks (448 px); Months at most 4 months (738 px) and Quarters 4 quarters (879 px), both
  // narrower than the box of a 1920 px window. The long range at every zoom: TEST-TT-073-06.
  test.slow(); // four page loads and a resize
  await open(page, "day");
  await expectFilled(page, "day");
  let m = await measure(page);
  expect(m.area).toBeLessThan(840);
  expect([m.ppd, m.scrolls]).toEqual([BASE.day, true]);
  await open(page, "week");
  await expectFilled(page, "week");
  m = await measure(page);
  expect(m.ppd).toBeGreaterThan(BASE.week);
  expect(m.scrolls).toBe(false);
  await page.setViewportSize({ width: 1920, height: 900 });
  for (const zoom of ["month", "quarter"]) {
    await open(page, zoom);
    await expectFilled(page, zoom);
    m = await measure(page);
    expect(m.area, zoom).toBeGreaterThan(879);
    expect(m.ppd, zoom).toBeGreaterThan(BASE[zoom]);
    expect(m.scrolls, zoom).toBe(false);
  }
});

test("the scale follows the box when the window is resized", async ({ page }) => {
  // TEST-TT-037-03 verifies REQ-TT-037-03.
  await open(page, "week");
  await expectFilled(page, "1440 px");
  const narrow = (await measure(page)).ppd;
  expect(narrow).toBeGreaterThan(BASE.week);
  await page.setViewportSize({ width: 1920, height: 900 });
  await expectFilled(page, "1920 px");
  expect((await measure(page)).ppd).toBeGreaterThan(narrow);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(async () => (await measure(page)).ppd).toBe(narrow);
  await expectFilled(page, "back to 1440 px");
});

test("dates, milestones and dragging use the stretched scale", async ({ page }) => {
  // TEST-TT-037-04 verifies REQ-TT-037-04.
  await open(page, "week");
  await expectFilled(page, "week");
  const m = await measure(page);
  expect(m.ppd).toBeGreaterThan(BASE.week);
  const at = (day: number) => m.plot.x + (day - m.first) * m.ppd;

  const today = (await page.getByTestId("today-pill").boundingBox())!;
  expect(Math.abs(today.x + today.width / 2 - at(dayNumber(isoIn(0)) + 0.5))).toBeLessThanOrEqual(1.5);
  const chip = page.locator("button[data-milestone]").first();
  const chipBox = (await chip.boundingBox())!;
  expect(Math.abs(chipBox.x + 7 - at(dayNumber((await chip.getAttribute("data-day"))!) + 0.5))).toBeLessThanOrEqual(1.5);
  await evidence(page, "roadmap-week-filled");

  // drag Ship's end ten days' width to the right: its due date moves ten days, in one PATCH
  const rail = page.locator(`button[data-task-id="${ship}"]`);
  const end = at(dayNumber((await rail.getAttribute("data-end"))!) + 1) - 2;
  const y = m.plot.y + Number(await rail.getAttribute("data-row")) * 28 + 14;
  const bodies: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().endsWith(`/api/tasks/${ship}`) && bodies.push(r.postData() ?? ""));
  await page.mouse.move(end, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(end + (10 * m.ppd * i) / 8, y);
  await page.mouse.up();
  await expect(rail).toHaveAttribute("data-end", isoIn(15));
  expect(bodies.map((b) => JSON.parse(b))).toEqual([{ due_date: isoIn(15) }]);
});
