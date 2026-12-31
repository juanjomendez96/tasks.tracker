import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../../helpers";

// TT-073 on a phone: a swipe pans the timeline, and the oldest bar is drawn at its row.

const DAY = 86_400_000;
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const ANCIENT_START = "2023-12-31";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
let seed: Seed;
let ancient: number;
let thisWeek: number;

test.beforeAll(async () => {
  seed = await seedProject("roadmap phone range");
  ancient = await seed.task("Ancient", "Todo", { start_date: ANCIENT_START, due_date: "2024-02-09" });
  thisWeek = await seed.task("This week", "Todo", { start_date: isoIn(-2), due_date: isoIn(5) });
  await seed.task("Far ahead", "Todo", { start_date: isoIn(2 * 365), due_date: isoIn(2 * 365 + 30) });
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("a swipe over the timeline pans it, and the oldest bar is drawn at its row", async ({ page }) => {
  // TEST-TT-073-08 verifies REQ-TT-073-05 on a phone.
  // TEST-TT-082-01 verifies REQ-TT-082-01 at both sides of a month boundary.
  await page.goto(`/p/${seed.project.slug}/roadmap`);
  const chart = page.getByRole("img", { name: "Roadmap timeline" });
  await expect(chart).toHaveAttribute("data-ready", "true");
  const scroller = page.getByLabel("Scrollable roadmap");
  await scroller.scrollIntoViewIfNeeded();
  const before = await scroller.evaluate((el) => el.scrollLeft);
  const area = (await scroller.boundingBox())!;
  const top = (await page.getByTestId("timeline").boundingBox())!.y;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.synthesizeScrollGesture", {
    x: Math.round(area.x + area.width - 60),
    y: Math.round(top + 14),
    xDistance: 150,
    yDistance: 0,
    gestureSourceType: "touch",
    speed: 2000,
  });
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeLessThan(before - 100);

  // the oldest bar's start, 24 px into the view
  const timeline = page.getByTestId("timeline");
  const first = Number(await timeline.getAttribute("data-start-day"));
  const ppd = Number(await timeline.getAttribute("data-px-per-day"));
  const start = (dayNumber(ANCIENT_START) - first) * ppd;
  await scroller.evaluate((el, left) => (el.scrollLeft = left), start - 24);
  const box = (await timeline.boundingBox())!;
  const row = (await page.locator(`button[data-task-id="${ancient}"]`).boundingBox())!;
  const canvas = timeline.locator("canvas").first();
  const x = box.x + start + 10;
  await expect
    .poll(() =>
      canvas.evaluate(
        (c: HTMLCanvasElement, { x, y }) => {
          const rect = c.getBoundingClientRect();
          const ratio = c.width / rect.width;
          return c.getContext("2d")!.getImageData(Math.round((x - rect.left) * ratio), Math.round((y - rect.top) * ratio), 1, 1).data[3];
        },
        { x, y: row.y + row.height / 2 },
      ),
    )
    .toBeGreaterThan(200);

  // TEST-TT-073-17 verifies REQ-TT-073-17 on a phone: the month at the left edge keeps its whole label
  const left = first + (start - 24) / ppd;
  const month = new Date(left * DAY);
  const label = scroller.getByText(`${MONTHS[month.getUTCMonth()]} ${month.getUTCFullYear()}`, { exact: true });
  const rail = (await page.getByRole("list", { name: "Tasks on the roadmap" }).boundingBox())!;
  await expect.poll(async () => (await label.boundingBox())?.x ?? 0).toBeGreaterThanOrEqual(rail.x + rail.width - 1);
  await expect.poll(async () => (await label.boundingBox())?.x ?? 0).toBeLessThanOrEqual(rail.x + rail.width + 2);
  const next = scroller.getByText("Jan 2024", { exact: true });
  await expect.poll(async () => {
    const active = await label.boundingBox();
    const adjacent = await next.boundingBox();
    return active && adjacent ? active.x + active.width <= adjacent.x + 1 : false;
  }).toBe(true);
  const viewport = (await scroller.boundingBox())!;
  await expect.poll(async () => {
    const adjacent = await next.boundingBox();
    return adjacent ? adjacent.x + adjacent.width <= viewport.x + viewport.width + 1 : false;
  }).toBe(true);
  await page.waitForTimeout(300);
  await evidence(page, "roadmap-range-phone-before-boundary");

  // The January label takes over just inside the next period and clears the February label.
  await scroller.evaluate((el, left) => (el.scrollLeft = left), (dayNumber("2024-01-02") - first) * ppd);
  const january = scroller.getByText("Jan 2024", { exact: true });
  const february = scroller.getByText("Feb 2024", { exact: true });
  await expect.poll(async () => (await january.boundingBox())?.x ?? 0).toBeGreaterThanOrEqual(rail.x + rail.width - 1);
  await expect.poll(async () => (await january.boundingBox())?.x ?? 0).toBeLessThanOrEqual(rail.x + rail.width + 2);
  await expect(label).toBeHidden();
  await expect.poll(async () => {
    const active = await january.boundingBox();
    const adjacent = await february.boundingBox();
    return active && adjacent ? active.x + active.width <= adjacent.x + 1 : false;
  }).toBe(true);
  await expect.poll(async () => {
    const adjacent = await february.boundingBox();
    return adjacent ? adjacent.x + adjacent.width <= viewport.x + viewport.width + 1 : false;
  }).toBe(true);
  await evidence(page, "roadmap-range-phone-after-boundary");
});

test("a swipe that starts on a bar scrolls the timeline and changes no dates", async ({ page }) => {
  // TEST-TT-073-08 verifies REQ-TT-073-05 on a phone (RISK-TT-073-07): touch never drags a bar.
  const patches: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && patches.push(r.url()));
  await page.goto(`/p/${seed.project.slug}/roadmap`);
  await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
  const scroller = page.getByLabel("Scrollable roadmap");
  await scroller.scrollIntoViewIfNeeded();
  const timeline = page.getByTestId("timeline");
  const box = (await timeline.boundingBox())!;
  const first = Number(await timeline.getAttribute("data-start-day"));
  const ppd = Number(await timeline.getAttribute("data-px-per-day"));
  const row = (await page.locator(`button[data-task-id="${thisWeek}"]`).boundingBox())!;
  const x = box.x + (dayNumber(isoIn(1)) - first) * ppd; // the middle of the bar, which is in view at today
  const before = await scroller.evaluate((el) => el.scrollLeft);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.synthesizeScrollGesture", {
    x: Math.round(x),
    y: Math.round(row.y + row.height / 2),
    xDistance: 150,
    yDistance: 0,
    gestureSourceType: "touch",
    speed: 2000,
  });
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeLessThan(before - 100);
  await page.waitForTimeout(500);
  expect(patches).toEqual([]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const stored = (await (await seed.api.get(`/api/tasks/${thisWeek}`)).json()) as { start_date: string; due_date: string };
  expect(stored).toMatchObject({ start_date: isoIn(-2), due_date: isoIn(5) });
});

test("the empty roadmap's note sits beside the phone's rail", async ({ page }) => {
  // TEST-TT-073-08 verifies REQ-TT-073-05 on a phone: the note follows the narrower rail.
  const empty = await seedProject("roadmap phone empty");
  try {
    await page.goto(`/p/${empty.project.slug}/roadmap`);
    const note = page.getByText("Nothing is scheduled yet.");
    await expect(note).toBeVisible();
    const rail = (await page.getByRole("list", { name: "Tasks on the roadmap" }).boundingBox())!;
    const gap = (await note.boundingBox())!.x - (rail.x + rail.width);
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThanOrEqual(24);
  } finally {
    await empty.cleanup();
  }
});
