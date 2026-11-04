import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-029: roadmap bars in their status colour, a hover box with the details, and a legend.

const DAY = 86_400_000;
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const REVIEW_COLOUR = "#e11d48";

let seed: Seed;
const ids: Record<string, number> = {};
let boardName = "";

test.beforeAll(async () => {
  seed = await seedProject("roadmap status");
  boardName = (await (await seed.api.get(`/api/projects/${seed.project.id}/boards`)).json())[0].name;
  await seed.api.patch(`/api/columns/${seed.columns.Review}`, { data: { color: REVIEW_COLOUR } });
  const v1 = await (await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name: "v1", target_date: isoIn(20) } })).json();
  ids.todoHigh = await seed.task("Write the plan", "Todo", { start_date: isoIn(1), due_date: isoIn(6), priority: "high", milestone_id: v1.id });
  ids.todoLow = await seed.task("Tidy the notes", "Todo", { start_date: isoIn(2), due_date: isoIn(5), priority: "low" });
  ids.progressHigh = await seed.task("Build the thing", "In Progress", { start_date: isoIn(-3), due_date: isoIn(8), priority: "high" });
  ids.review = await seed.task("Check the copy", "Review", { start_date: isoIn(-6), due_date: isoIn(-1), priority: "medium" });
  // the In Progress task blocks the plan and ends after it starts: a scheduling conflict
  await seed.api.post(`/api/tasks/${ids.progressHigh}/links`, { data: { other_id: ids.todoHigh, kind: "blocks" } });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const open = async (page: Page) => {
  await page.goto(`/p/${seed.project.slug}/roadmap?zoom=week`);
  await expect(page.getByTestId("timeline")).toHaveAttribute("data-bars", "4");
  await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
};

const colours = async (page: Page) =>
  JSON.parse((await page.getByTestId("timeline").getAttribute("data-colors"))!) as Record<string, string>;

test("bars are coloured by status, never by priority, and a column's own colour wins", async ({ page }) => {
  // TEST-TT-029-02 verifies REQ-TT-029-02.
  await open(page);
  const c = await colours(page);
  expect(c[ids.todoHigh]).toBeTruthy();
  expect(c[ids.todoHigh]).not.toBe(c[ids.progressHigh]); // same priority, other status
  expect(c[ids.todoHigh]).toBe(c[ids.todoLow]); // other priority, same status
  expect(c[ids.review]).toBe(REVIEW_COLOUR);
  await page.waitForTimeout(300);
  await evidence(page, "roadmap-status-colours");
});

test("hovering a bar or focusing its row shows a box with the task's details", async ({ page }) => {
  // TEST-TT-029-03 verifies REQ-TT-029-03.
  await open(page);
  const timeline = page.getByTestId("timeline");
  const box = (await timeline.boundingBox())!;
  const first = Number(await timeline.getAttribute("data-start-day"));
  const px = Number(await timeline.getAttribute("data-px-per-day"));
  const rail = page.locator(`button[data-task-id="${ids.todoHigh}"]`);
  const x0 = box.x + (dayNumber((await rail.getAttribute("data-start"))!) - first) * px;
  const x1 = box.x + (dayNumber((await rail.getAttribute("data-end"))!) + 1 - first) * px;
  const y = box.y + Number(await rail.getAttribute("data-row")) * 28 + 14;

  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toHaveCount(0);
  await page.mouse.move((x0 + x1) / 2, y);
  await expect(tooltip).toBeVisible();
  const key = (await rail.locator("span").first().textContent())!;
  for (const text of [key, "Write the plan", "Todo", "high", `${short(isoIn(1))} → ${short(isoIn(6))}`, "v1", boardName, "Starts before a blocker is finished"])
    await expect(tooltip).toContainText(text, { ignoreCase: true });
  await expect(tooltip).not.toContainText("Overdue");
  await page.waitForTimeout(200);
  await evidence(page, "roadmap-hover-box");

  // moving off the bar, to an empty part of the timeline, hides it
  await page.mouse.move(x1 + 200, box.y + 2);
  await expect(tooltip).toHaveCount(0);

  // the keyboard reaches the same box through the rail
  await page.locator(`button[data-task-id="${ids.review}"]`).focus();
  await expect(tooltip).toBeVisible();
  for (const text of ["Check the copy", "Review", "medium", "Overdue", "No milestone"]) await expect(tooltip).toContainText(text);
  await page.locator(`button[data-task-id="${ids.review}"]`).blur();
  await expect(tooltip).toHaveCount(0);
});

test("the legend lists exactly the drawn statuses, in their bar colours and board order", async ({ page }) => {
  // TEST-TT-029-04 verifies REQ-TT-029-04.
  await open(page);
  const legend = page.getByRole("list", { name: "Statuses" });
  const chips = legend.getByRole("listitem");
  await expect(chips).toHaveText(["Todo", "In Progress", "Review"]);
  const c = await colours(page);
  const expected = [c[ids.todoHigh], c[ids.progressHigh], c[ids.review]];
  for (const [i, colour] of expected.entries()) await expect(chips.nth(i)).toHaveAttribute("data-color", colour);
});
