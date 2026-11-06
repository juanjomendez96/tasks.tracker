import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-037: at every zoom the roadmap fills its box; a short window stretches the scale.

const DAY = 86_400_000;
const RAIL = 232;
const BASE: Record<string, number> = { day: 40, week: 16, month: 6, quarter: 2.4 };
const ZOOMS = ["day", "week", "month", "quarter"];
const WINDOWS = [3, 6, 12, 24];
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

let seed: Seed;
let ship: number;

test.beforeAll(async () => {
  seed = await seedProject("roadmap fill");
  for (const [name, days] of [["v1", 20], ["v2", 60]] as const)
    await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name, target_date: isoIn(days) } });
  await seed.task("Design", "Todo", { start_date: isoIn(-10), due_date: isoIn(15) });
  await seed.task("Build", "Todo", { start_date: isoIn(10), due_date: isoIn(70) });
  ship = await seed.task("Ship", "Todo", { start_date: isoIn(30), due_date: isoIn(50) });
});

test.afterAll(async () => {
  await seed.cleanup();
});

async function open(page: Page, zoom: string, months: number) {
  await page.goto(`/p/${seed.project.slug}/roadmap?zoom=${zoom}&months=${months}`);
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

/** The plot reaches the box's right edge (no blank band) and the canvas is as wide as the plot. */
async function expectFilled(page: Page, what: string) {
  await expect.poll(async () => {
    const m = await measure(page);
    return m.plot.width >= m.area - 1 && Math.abs(m.canvas - m.plot.width) <= 1;
  }, { message: what }).toBe(true);
}

test("the plot fills its box at every zoom and window", async ({ page }) => {
  // TEST-TT-037-01 verifies REQ-TT-037-01.
  for (const zoom of ZOOMS)
    for (const months of WINDOWS) {
      await open(page, zoom, months);
      await expectFilled(page, `${zoom}, ${months} months`);
    }
});

test("a window that is already wide keeps its zoom's scale and scrolls", async ({ page }) => {
  // TEST-TT-037-02 verifies REQ-TT-037-02: the scale only ever stretches.
  for (const zoom of ZOOMS)
    for (const months of WINDOWS) {
      await open(page, zoom, months);
      await expectFilled(page, `${zoom}, ${months} months`);
      const m = await measure(page);
      const days = Math.round(m.plot.width / m.ppd);
      if (days * BASE[zoom] >= m.area) {
        expect(m.ppd, `${zoom}, ${months} months`).toBe(BASE[zoom]);
        expect(m.scrolls, `${zoom}, ${months} months`).toBe(true);
      } else {
        expect(m.ppd, `${zoom}, ${months} months`).toBeGreaterThan(BASE[zoom]);
        expect(m.scrolls, `${zoom}, ${months} months`).toBe(false);
      }
    }
});

test("the scale follows the box when the window is resized", async ({ page }) => {
  // TEST-TT-037-03 verifies REQ-TT-037-03.
  await open(page, "quarter", 6);
  await expectFilled(page, "1440 px");
  const narrow = (await measure(page)).ppd;
  expect(narrow).toBeGreaterThan(BASE.quarter);
  await page.setViewportSize({ width: 1920, height: 900 });
  await expectFilled(page, "1920 px");
  expect((await measure(page)).ppd).toBeGreaterThan(narrow);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(async () => (await measure(page)).ppd).toBe(narrow);
  await expectFilled(page, "back to 1440 px");
});

test("dates, milestones and dragging use the stretched scale", async ({ page }) => {
  // TEST-TT-037-04 verifies REQ-TT-037-04.
  await open(page, "quarter", 6);
  await expectFilled(page, "quarter, 6 months");
  const m = await measure(page);
  expect(m.ppd).toBeGreaterThan(BASE.quarter);
  const at = (day: number) => m.plot.x + (day - m.first) * m.ppd;

  const today = (await page.getByTestId("today-pill").boundingBox())!;
  expect(Math.abs(today.x + today.width / 2 - at(dayNumber(isoIn(0)) + 0.5))).toBeLessThanOrEqual(1.5);
  const chip = page.locator("button[data-milestone]").first();
  const chipBox = (await chip.boundingBox())!;
  expect(Math.abs(chipBox.x + 7 - at(dayNumber((await chip.getAttribute("data-day"))!) + 0.5))).toBeLessThanOrEqual(1.5);
  await evidence(page, "roadmap-quarter-filled");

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
  await expect(rail).toHaveAttribute("data-end", isoIn(60));
  expect(bodies.map((b) => JSON.parse(b))).toEqual([{ due_date: isoIn(60) }]);
});
