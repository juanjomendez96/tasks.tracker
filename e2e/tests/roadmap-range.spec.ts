import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-073: every dated task can be reached on the timeline, however old or far ahead, at every zoom.

const DAY = 86_400_000;
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const BASE: Record<string, number> = { day: 40, week: 16, month: 6, quarter: 2.4 };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ZOOMS = [
  ["day", "Days"],
  ["week", "Weeks"],
  ["month", "Months"],
  ["quarter", "Quarters"],
] as const;

let seed: Seed;
const ids: Record<string, number> = {};

test.beforeAll(async () => {
  seed = await seedProject("roadmap range");
  ids.ancient = await seed.task("Ancient", "Done", { start_date: isoIn(-5 * 365), due_date: isoIn(-5 * 365 + 30) });
  ids.lastYear = await seed.task("Last year", "Todo", { start_date: isoIn(-400), due_date: isoIn(-380) });
  ids.straddles = await seed.task("Straddles", "Todo", { start_date: isoIn(-120), due_date: isoIn(20) });
  ids.now = await seed.task("This week", "Todo", { start_date: isoIn(-2), due_date: isoIn(5) });
  ids.far = await seed.task("Far ahead", "Todo", { start_date: isoIn(3 * 365), due_date: isoIn(3 * 365 + 20) });
  ids.onlyDue = await seed.task("Only due", "Todo", { due_date: isoIn(900) });
  await seed.task("Unscheduled", "Todo");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const scroller = (page: Page) => page.getByLabel("Scrollable roadmap");
const timeline = (page: Page) => page.getByTestId("timeline");
const canvas = (page: Page) => timeline(page).locator("canvas").first();
const frames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

async function open(page: Page, zoom: string) {
  await page.goto(`/p/${seed.project.slug}/roadmap?zoom=${zoom}`);
  await expect(timeline(page)).toHaveAttribute("data-bars", "6");
  await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
}

async function scrollTo(page: Page, where: "start" | "end") {
  await scroller(page).evaluate((el, w) => {
    el.scrollLeft = w === "start" ? 0 : el.scrollWidth;
  }, where);
  await frames(page);
}

/** The part of the scrolling box beside the rail, on screen. */
async function visibleArea(page: Page) {
  const rail = (await page.getByRole("list", { name: "Tasks on the roadmap" }).boundingBox())!;
  const box = (await scroller(page).boundingBox())!;
  const clientWidth = await scroller(page).evaluate((el) => el.clientWidth);
  return { left: box.x + rail.width + 1, right: box.x + clientWidth - 1 };
}

/** A task's bar on screen: its part in the visible box, at the height of its row in the rail. */
async function barOf(page: Page, id: number) {
  const box = (await timeline(page).boundingBox())!;
  const first = Number(await timeline(page).getAttribute("data-start-day"));
  const ppd = Number(await timeline(page).getAttribute("data-px-per-day"));
  const row = page.locator(`button[data-task-id="${id}"]`);
  const rowBox = (await row.boundingBox())!;
  const area = await visibleArea(page);
  const left = Math.max(box.x + (dayNumber((await row.getAttribute("data-start"))!) - first) * ppd, area.left);
  const right = Math.min(box.x + (dayNumber((await row.getAttribute("data-end"))!) + 1 - first) * ppd, area.right);
  return { x: (left + right) / 2, y: rowBox.y + rowBox.height / 2, inView: right - left >= 6 };
}

/** The canvas really has paint there (5 px in a row), not only a shape the pointer can find. */
async function painted(page: Page, point: { x: number; y: number }) {
  return canvas(page).evaluate((c: HTMLCanvasElement, { x, y }) => {
    const rect = c.getBoundingClientRect();
    const ratio = c.width / rect.width;
    const px = c.getContext("2d")!.getImageData(Math.round((x - rect.left) * ratio) - 2, Math.round((y - rect.top) * ratio), 5, 1).data;
    return [0, 1, 2, 3, 4].every((i) => px[i * 4 + 3] > 60);
  }, point);
}

async function expectDrawn(page: Page, id: number) {
  const bar = await barOf(page, id);
  expect(bar.inView, `bar ${id} in view`).toBe(true);
  expect(await painted(page, bar), `bar ${id} painted at its row`).toBe(true);
  return bar;
}

for (const [zoom, label] of ZOOMS) {
  test(`${label}: opens at today, reaches the oldest and the newest bar, and Today comes back`, async ({ page }) => {
    // TEST-TT-073-06 verifies REQ-TT-073-01, REQ-TT-073-05 and REQ-TT-073-12 (hover) at every zoom.
    // TEST-TT-073-09 verifies REQ-TT-073-07 and REQ-TT-073-08.
    // TEST-TT-037-02 verifies REQ-TT-037-02 for a long range: eight years keep each zoom's own scale.
    await open(page, zoom);
    await expect(timeline(page)).toHaveAttribute("data-px-per-day", String(BASE[zoom]));
    await expect(page.getByTestId("today-pill")).toBeInViewport();
    await expectDrawn(page, ids.now);

    await scrollTo(page, "start");
    await expect(page.getByTestId("today-pill")).not.toBeInViewport();
    const oldest = await expectDrawn(page, ids.ancient);
    await page.mouse.move(oldest.x, oldest.y);
    await expect(page.getByRole("tooltip")).toContainText("Ancient");
    if (zoom === "month") await page.waitForTimeout(300), await evidence(page, "roadmap-range-oldest"); // after the fade-in

    await scrollTo(page, "end");
    const newest = await expectDrawn(page, ids.far);
    await page.mouse.move(newest.x, newest.y);
    await expect(page.getByRole("tooltip")).toContainText("Far ahead");
    if (zoom === "month") await page.waitForTimeout(300), await evidence(page, "roadmap-range-newest");

    await page.getByRole("button", { name: "Today", exact: true }).click();
    await expect(page.getByTestId("today-pill")).toBeInViewport();
    await expectDrawn(page, ids.now);
  });
}

test.describe("on a high-density screen", () => {
  test.use({ deviceScaleFactor: 2 });

  test("Days over eight years: a box-sized canvas at the screen's ratio, and labels only around the view", async ({ page }) => {
    // TEST-TT-073-07 verifies REQ-TT-073-05 and REQ-TT-073-06, and REQ-TT-028-03 as superseded by them:
    // the timeline is drawn whatever its size.
    await open(page, "day");
    const { clientWidth, scrollWidth } = await scroller(page).evaluate((el) => ({ clientWidth: el.clientWidth, scrollWidth: el.scrollWidth }));
    expect(scrollWidth).toBeGreaterThan(100_000); // eight years at 40 px a day
    const rail = (await page.getByRole("list", { name: "Tasks on the roadmap" }).boundingBox())!.width;
    const shown = (await canvas(page).boundingBox())!;
    expect(shown.width).toBeLessThanOrEqual(clientWidth - rail + 1);
    expect(Number(await canvas(page).getAttribute("width"))).toBe(Math.round(shown.width * 2));
    for (const where of ["start", "end"] as const) {
      await scrollTo(page, where);
      const left = await scroller(page).evaluate((el) => el.scrollLeft);
      const first = Number(await timeline(page).getAttribute("data-start-day")) + Math.floor(left / 40);
      for (const day of [first, first + 5, first + Math.floor(shown.width / 40) - 1])
        await expect(page.locator(`[data-day-label="${day}"]`)).toHaveCount(1);
      expect(await page.locator("[data-day-label]").count()).toBeLessThanOrEqual((3 * shown.width) / 40 + 3);
    }
    await expectDrawn(page, ids.far);
  });
});

test("a rail row brings its bar into view, and a click still opens the task", async ({ page }) => {
  // TEST-TT-073-10 verifies REQ-TT-073-09.
  await open(page, "month");
  expect((await barOf(page, ids.ancient)).inView).toBe(false);
  await page.locator(`button[data-task-id="${ids.ancient}"]`).focus();
  await frames(page);
  await expectDrawn(page, ids.ancient);
  await page.locator(`button[data-task-id="${ids.far}"]`).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Far ahead").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectDrawn(page, ids.far);
});

test("dragging the empty timeline pans it, and new data keeps the date at the left edge", async ({ page }) => {
  // TEST-TT-073-11 verifies REQ-TT-073-11 and REQ-TT-073-10.
  await open(page, "week");
  const lane = (await page.getByRole("list", { name: "Tasks on the roadmap" }).locator("li").first().boundingBox())!;
  const area = await visibleArea(page);
  const before = await scroller(page).evaluate((el) => el.scrollLeft);
  const from = { x: (area.left + area.right) / 2 - 150, y: lane.y + lane.height / 2 }; // the lane's header row: no bar there
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(from.x + 30 * i, from.y + 0);
  await page.mouse.up();
  await expect.poll(() => scroller(page).evaluate((el) => el.scrollLeft)).toBe(before - 300);

  const leftDay = async () => {
    const left = await scroller(page).evaluate((el) => el.scrollLeft);
    return Number(await timeline(page).getAttribute("data-start-day")) + left / Number(await timeline(page).getAttribute("data-px-per-day"));
  };
  const day = await leftDay();
  const startDay = await timeline(page).getAttribute("data-start-day");
  const older = await seed.task("Even older", "Done", { start_date: isoIn(-8 * 365), due_date: isoIn(-8 * 365 + 10) });
  await expect(timeline(page)).not.toHaveAttribute("data-start-day", startDay!);
  await frames(page);
  expect(Math.abs((await leftDay()) - day)).toBeLessThan(0.5);
  await seed.api.delete(`/api/tasks/${older}`);
  await expect(timeline(page)).toHaveAttribute("data-start-day", startDay!);
  await frames(page);
  expect(Math.abs((await leftDay()) - day)).toBeLessThan(0.5);
});

test("at the oldest end, dragging a bar a week later saves dates a week later", async ({ page }) => {
  // TEST-TT-073-12 verifies REQ-TT-073-12.
  await open(page, "day");
  await scrollTo(page, "start");
  const bar = await expectDrawn(page, ids.ancient);
  const bodies: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().endsWith(`/api/tasks/${ids.ancient}`) && bodies.push(r.postData() ?? ""));
  await page.mouse.move(bar.x, bar.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(bar.x + (281 * i) / 10, bar.y);
  await page.mouse.up();
  const want = { start_date: isoIn(-5 * 365 + 7), due_date: isoIn(-5 * 365 + 37) };
  await expect.poll(() => bodies.map((b) => JSON.parse(b))).toEqual([want]);
  const stored = async () => (await (await seed.api.get(`/api/tasks/${ids.ancient}`)).json()) as { start_date: string; due_date: string };
  await expect.poll(async () => (await stored()).due_date).toBe(want.due_date);
  expect(await stored()).toMatchObject(want);
});

test("an old link with months= opens the whole range", async ({ page }) => {
  // TEST-TT-073-14 verifies REQ-TT-073-14 on the page (and REQ-TT-073-02: no Window select).
  await page.goto(`/p/${seed.project.slug}/roadmap?zoom=month&months=3`);
  await expect(timeline(page)).toHaveAttribute("data-bars", "6");
  await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
  await expect(page.getByRole("combobox", { name: "Window" })).toHaveCount(0);
  await scrollTo(page, "start");
  await expectDrawn(page, ids.ancient);
});

test("the hover box stays while its bar stays under the pointer, and goes with it", async ({ page }) => {
  // TEST-TT-073-16 verifies REQ-TT-073-16.
  await open(page, "month");
  const bar = await expectDrawn(page, ids.now);
  await page.mouse.move(bar.x, bar.y);
  await expect(page.getByRole("tooltip")).toContainText("This week");
  for (let i = 0; i < 3; i++) {
    await scroller(page).evaluate((el) => (el.scrollLeft += 4)); // less than a day each time: still on the bar
    await frames(page);
    await expect(page.getByRole("tooltip")).toContainText("This week");
  }
  await scroller(page).evaluate((el) => (el.scrollLeft += 300));
  await frames(page);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("the leftmost month keeps its label whole at the rail's edge", async ({ page }) => {
  // TEST-TT-073-17 verifies REQ-TT-073-17 on a desktop.
  await open(page, "month");
  const first = Number(await timeline(page).getAttribute("data-start-day"));
  const now = new Date();
  const firstOfMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) / DAY;
  const name = `${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()}`;
  // the view starts ten days into this month: the label's own place is behind the rail
  await scroller(page).evaluate((el, x) => (el.scrollLeft = x), (firstOfMonth - first + 10) * 6);
  await frames(page);
  const area = await visibleArea(page);
  const label = scroller(page).getByText(name, { exact: true });
  await expect(label).toBeVisible();
  const box = (await label.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(area.left - 1);
  expect(box.x).toBeLessThan(area.left + 12);
  await evidence(page, "roadmap-range-sticky-label");
});

test("a bar dragged during a scroll is saved where its preview was", async ({ page }) => {
  // TEST-TT-073-15 verifies REQ-TT-073-15.
  await open(page, "day");
  const bar = await expectDrawn(page, ids.now);
  const bodies: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().endsWith(`/api/tasks/${ids.now}`) && bodies.push(r.postData() ?? ""));
  await page.mouse.move(bar.x, bar.y);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(bar.x + (40 * i) / 5, bar.y); // one day
  await scroller(page).evaluate((el) => (el.scrollLeft += 200)); // five days, the pointer still
  await frames(page);
  await page.mouse.up();
  const want = { start_date: isoIn(-2 + 6), due_date: isoIn(5 + 6) };
  await expect.poll(() => bodies.map((b) => JSON.parse(b))).toEqual([want]);
  const stored = async () => (await (await seed.api.get(`/api/tasks/${ids.now}`)).json()) as { start_date: string; due_date: string };
  await expect.poll(async () => (await stored()).due_date).toBe(want.due_date);
  expect(await stored()).toMatchObject(want);
});
