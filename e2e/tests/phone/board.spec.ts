import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../../helpers";

// The board on a phone (TT-052): one column at a time, touch, moving without dragging.

let seed: Seed;
let planId: number;
let moveId: number;

test.beforeAll(async () => {
  seed = await seedProject("phone board");
  planId = await seed.task("Plan the phone release", "Backlog", { priority: "high", tags: ["mobile"] });
  moveId = await seed.task("Move me without dragging", "Backlog");
  await seed.task("Write the notes", "Todo");
  await seed.task("Shipped already", "Done");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const board = (page: Page) => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
const switcher = (page: Page) => page.getByRole("navigation", { name: "Columns" });
const lane = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const columnOf = async (id: number) => ((await (await seed.api.get(`/api/tasks/${id}`)).json()) as { column_id: number }).column_id;

test("the board shows one column at a time and a switcher with counts", async ({ page }) => {
  // TEST-TT-052-02 verifies REQ-TT-052-02.
  await board(page);
  const nav = switcher(page);
  await expect(nav.getByRole("button", { name: "Backlog 2" })).toHaveAttribute("aria-current", "true");
  await expect(nav.getByRole("button", { name: "Todo 1" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Done 1" })).toBeVisible();

  // One lane fills the lanes' box.
  const width = await lane(page, "Backlog").evaluate((el) => el.getBoundingClientRect().width);
  const box = await lane(page, "Backlog").evaluate((el) => (el.parentElement as HTMLElement).clientWidth);
  expect(width).toBeGreaterThan(box * 0.85);
  await evidence(page, "phone-board");

  await nav.getByRole("button", { name: "Done 1" }).click();
  await expect(lane(page, "Done")).toBeInViewport({ ratio: 0.9 });
  await expect(lane(page, "Backlog")).not.toBeInViewport();
  await expect(nav.getByRole("button", { name: "Done 1" })).toHaveAttribute("aria-current", "true");
  await evidence(page, "phone-board-done");

  // A collapsed column keeps working.
  await page.getByRole("button", { name: "Collapse Done" }).click();
  await expect(page.locator('section[aria-label="Done"][data-collapsed="true"]')).toBeVisible();
  await page.getByRole("button", { name: "Expand Done" }).click();
  await expect(page.getByRole("button", { name: "Collapse Done" })).toBeVisible();
});

test("a quick swipe that starts on a card scrolls to the next column and moves nothing", async ({ page }) => {
  // TEST-TT-052-03 verifies REQ-TT-052-03.
  await board(page);
  const card = page.getByText("Plan the phone release", { exact: true });
  const at = await card.boundingBox();
  if (!at) throw new Error("no card");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.synthesizeScrollGesture", {
    x: Math.round(at.x + at.width / 2),
    y: Math.round(at.y + at.height / 2),
    xDistance: -260,
    yDistance: 0,
    gestureSourceType: "touch",
    speed: 2000,
  });
  await expect(switcher(page).getByRole("button", { name: "Todo 1" })).toHaveAttribute("aria-current", "true");
  await expect(lane(page, "Todo")).toBeInViewport({ ratio: 0.9 });
  expect(await columnOf(planId)).toBe(seed.columns.Backlog);
});

test("a card moves to another column from its Move picker, without dragging", async ({ page }) => {
  // TEST-TT-052-04 verifies REQ-TT-052-04.
  await board(page);
  await page.getByLabel("Move “Move me without dragging” to column").selectOption({ label: "In Progress" });
  await expect.poll(() => columnOf(moveId)).toBe(seed.columns["In Progress"]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(switcher(page).getByRole("button", { name: "In Progress 1" })).toBeVisible();
  await evidence(page, "phone-board-move-picker");
});

/** The box of an element, or a failure. */
const box = async (locator: ReturnType<Page["locator"]>) => {
  const b = await locator.boundingBox();
  if (!b) throw new Error("not on screen");
  return b;
};

test("the task dialog fills the screen, stacks its rail and saves an edit and a comment", async ({ page }) => {
  // TEST-TT-052-05 verifies REQ-TT-052-05.
  await board(page);
  await page.getByText("Plan the phone release", { exact: true }).tap();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect.poll(async () => box(dialog)).toEqual({ x: 0, y: 0, width: 390, height: 664 });
  await evidence(page, "phone-task-dialog");

  // The facts rail comes after the story, not beside it.
  const comments = await box(dialog.getByRole("region", { name: "Comments" }));
  const properties = await box(dialog.getByRole("heading", { name: "Properties" }));
  expect(properties.y).toBeGreaterThan(comments.y + comments.height - 1);

  await dialog.getByRole("button", { name: /^Title:/ }).click();
  await dialog.getByLabel("Title", { exact: true }).fill("Plan the phone release v2");
  await dialog.getByLabel("Title", { exact: true }).press("Enter");
  await expect
    .poll(async () => ((await (await seed.api.get(`/api/tasks/${planId}`)).json()) as { title: string }).title)
    .toBe("Plan the phone release v2");

  const thread = dialog.getByRole("region", { name: "Comments" });
  await thread.getByLabel("Write a comment").fill("Checked on a **phone**.");
  await thread.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(thread.getByText("phone", { exact: true })).toBeVisible();
  await evidence(page, "phone-task-dialog-comment");
});

test("the idea dialog fills the screen and its top bar does not overlap", async ({ page }) => {
  // TEST-TT-052-05 verifies REQ-TT-052-05.
  const made = await seed.api.post("/api/ideas", { data: { title: "Capture ideas on the bus", project_id: seed.project.id } });
  expect(made.ok()).toBeTruthy();
  await page.goto(`/p/${seed.project.slug}/ideas`);
  await page.getByText("Capture ideas on the bus").tap();
  const dialog = page.getByRole("dialog");
  await expect.poll(async () => box(dialog)).toEqual({ x: 0, y: 0, width: 390, height: 664 });
  const crumb = await box(dialog.getByText("Ideas", { exact: true }));
  const discard = await box(dialog.getByRole("button", { name: "Discard idea" }));
  const overlap =
    crumb.x < discard.x + discard.width &&
    discard.x < crumb.x + crumb.width &&
    crumb.y < discard.y + discard.height &&
    discard.y < crumb.y + crumb.height;
  expect(overlap).toBe(false);
  await evidence(page, "phone-idea-dialog");
});
