import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-060: inside a board lane, roadmap rows go by start date, earliest at the top.

const DAY = 86_400_000;
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

let seed: Seed;
const ids: Record<string, number> = {};

test.beforeAll(async () => {
  seed = await seedProject("roadmap order");
  // Board order (column, then position) is the opposite of the start dates.
  ids.late = await seed.task("Starts in three weeks", "Todo", { start_date: isoIn(21), due_date: isoIn(30) });
  ids.middle = await seed.task("Starts next week", "Todo", { start_date: isoIn(7), due_date: isoIn(20) });
  ids.early = await seed.task("Started last week", "Done", { start_date: isoIn(-7), due_date: isoIn(3) });
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("the first row's bar is the one that starts earliest", async ({ page }) => {
  // TEST-TT-060-04 verifies REQ-TT-060-04.
  await page.goto(`/p/${seed.project.slug}/roadmap?zoom=week`);
  await expect(page.getByTestId("timeline")).toHaveAttribute("data-bars", "3");
  await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
  const rows = page.locator("button[data-task-id]");
  await expect(rows).toHaveCount(3);
  const order = await rows.evaluateAll((els) =>
    els
      .map((el) => ({ id: Number(el.getAttribute("data-task-id")), row: Number(el.getAttribute("data-row")), start: el.getAttribute("data-start")! }))
      .sort((a, b) => a.row - b.row),
  );
  expect(order.map((r) => r.id)).toEqual([ids.early, ids.middle, ids.late]);
  expect(order.map((r) => r.start)).toEqual([isoIn(-7), isoIn(7), isoIn(21)]);
  await page.waitForTimeout(300);
  await evidence(page, "roadmap-by-start-date");
});
