import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../helpers";

// TT-057: reloading a page shows what was on screen; the URL holds it, and Back closes a dialog.

let seed: Seed;
let other: Seed;
let parent: number;
let foreign: number; // a task of another project

const isoIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

test.beforeAll(async () => {
  seed = await seedProject("reload state");
  other = await seedProject("reload other");
  parent = await seed.task("Release the importer", "Todo", { due_date: isoIn(6) });
  await seed.task("Announce it", "Backlog", { parent_id: parent });
  await seed.task("Tidy the backlog", "Backlog");
  const done = await seed.task("Ship the exporter", "Backlog");
  await seed.api.post(`/api/tasks/${done}/move`, { data: { column_id: seed.columns["Done"] } });
  foreign = await other.task("Somebody else's task", "Todo");
  await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "Dark mode for the board" } });
  await other.api.post("/api/ideas", { data: { project_id: other.project.id, title: "An idea elsewhere" } });
});

test.afterAll(async () => {
  await seed.cleanup();
  await other.cleanup();
});

const boardUrl = () => `/p/${seed.project.slug}/b/${seed.boardSlug}`;
const query = (page: Page) => new URL(page.url()).searchParams;
const dialogTitled = (page: Page, title: RegExp) => page.getByRole("dialog").getByRole("heading", { name: title });

test.describe("task dialogs", () => {
  test("a task opened from a card, then a subtask from its dialog, is open again after a reload", async ({ page }) => {
    // TEST-TT-057-01 verifies REQ-TT-057-01.
    await page.goto(boardUrl());
    await page.getByText("Release the importer", { exact: true }).click();
    await expect(dialogTitled(page, /Release the importer/)).toBeVisible();
    await expect.poll(() => query(page).get("task")).toBe(String(parent));
    await page.reload();
    await expect(dialogTitled(page, /Release the importer/)).toBeVisible();
    await evidence(page, "reload-board-task-dialog");

    await page.getByRole("dialog").getByRole("region", { name: "Subtasks" }).getByRole("button", { name: /Announce it/ }).click();
    await expect(dialogTitled(page, /Announce it/)).toBeVisible();
    await page.reload();
    await expect(dialogTitled(page, /Announce it/)).toBeVisible();

    await page.getByRole("dialog").getByRole("button", { name: "Close" }).first().click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(query(page).get("task")).toBeNull();
  });

  test("Back closes a dialog opened on the page, and Close leaves no extra history entry", async ({ page }) => {
    // TEST-TT-057-07 verifies REQ-TT-057-07.
    await page.goto("/");
    await page.goto(boardUrl());
    await page.getByText("Release the importer", { exact: true }).click();
    await expect(dialogTitled(page, /Release the importer/)).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Tidy the backlog")).toBeVisible();
    expect(query(page).get("task")).toBeNull();

    // A linked task opened inside the dialog replaces it: one Back still closes the dialog.
    await page.getByText("Release the importer", { exact: true }).click();
    await page.getByRole("dialog").getByRole("region", { name: "Subtasks" }).getByRole("button", { name: /Announce it/ }).click();
    await expect(dialogTitled(page, /Announce it/)).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).first().click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(query(page).get("task")).toBeNull();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
  });

  test("Home and the roadmap keep their task dialog", async ({ page }) => {
    // TEST-TT-057-01 verifies REQ-TT-057-01 (Home, which took over My work; roadmap).
    await seed.api.patch(`/api/tasks/${parent}`, { data: { assignee_id: runAccount().id } });
    await page.goto("/");
    await page.getByRole("button", { name: /Release the importer/ }).first().click();
    await expect(dialogTitled(page, /Release the importer/)).toBeVisible();
    await page.reload();
    await expect(dialogTitled(page, /Release the importer/)).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.goto(`/p/${seed.project.slug}/roadmap`);
    await page.getByRole("list", { name: "Tasks on the roadmap" }).getByRole("button", { name: /Release the importer/ }).click();
    await expect(dialogTitled(page, /Release the importer/)).toBeVisible();
    await expect.poll(() => query(page).get("task")).toBe(String(parent));
    await page.reload();
    await expect(dialogTitled(page, /Release the importer/)).toBeVisible();
  });

  test("a task that is gone or not on this board opens nothing and the parameter is dropped", async ({ page }) => {
    // TEST-TT-057-06 verifies REQ-TT-057-06 (task).
    const gone = await seed.task("Deleted soon", "Todo");
    await seed.api.delete(`/api/tasks/${gone}`);
    for (const id of [gone, foreign]) {
      await page.goto(`${boardUrl()}?task=${id}&priority=high`);
      await expect.poll(() => query(page).get("task")).toBeNull();
      expect(query(page).get("priority")).toBe("high");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByText(/Couldn't|not found/i)).toHaveCount(0);
    }
  });
});

test("ideas keep the open idea and the project picked on All ideas", async ({ page }) => {
  // TEST-TT-057-02 verifies REQ-TT-057-02.
  await page.goto(`/p/${seed.project.slug}/ideas`);
  await page.getByRole("button", { name: /Dark mode for the board/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Title:.*Dark mode/ })).toBeVisible();
  await expect.poll(() => query(page).get("idea")).not.toBeNull();
  await page.reload();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Title:.*Dark mode/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/ideas");
  await page.getByLabel("Project", { exact: true }).selectOption(String(seed.project.id));
  await expect.poll(() => query(page).get("project")).toBe(String(seed.project.id));
  await page.reload();
  await expect(page.getByLabel("Project", { exact: true })).toHaveValue(String(seed.project.id));
  await expect(page.getByText("Dark mode for the board")).toBeVisible();
  await expect(page.getByText("An idea elsewhere")).toHaveCount(0);
});

test("an idea that is not in this project, or was deleted, opens nothing", async ({ page }) => {
  // TEST-TT-057-06 verifies REQ-TT-057-06 (idea).
  const elsewhere = (await (await other.api.get(`/api/ideas?project=${other.project.id}`)).json()) as { id: number }[];
  const made = (await (await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "Gone idea" } })).json()) as { id: number };
  await seed.api.delete(`/api/ideas/${made.id}`);
  for (const id of [elsewhere[0].id, made.id]) {
    await page.goto(`/p/${seed.project.slug}/ideas?idea=${id}`);
    await expect.poll(() => query(page).get("idea")).toBeNull();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("the Administration page keeps its view, search, Show removed and the open panel", async ({ page }) => {
  // TEST-TT-057-03 verifies REQ-TT-057-03.
  const me = runAccount().username;
  await page.goto("/admin/users");
  await page.getByLabel("Search users").fill(me);
  await page.getByLabel("Show removed").click();
  await expect(page.getByLabel("Show removed")).toBeChecked();
  await page.getByRole("button", { name: `Open ${me}`, exact: true }).click();
  await expect(page.getByRole("dialog", { name: me })).toBeVisible();
  await expect.poll(() => query(page).get("user")).toBe(String(runAccount().id));
  await page.reload();
  await expect(page.getByRole("dialog", { name: me })).toBeVisible();
  await expect(page.getByLabel("Search users")).toHaveValue(me);
  await expect(page.getByLabel("Show removed")).toBeChecked();
  await evidence(page, "reload-users-panel");
  await page.getByRole("dialog", { name: me }).getByRole("button", { name: "Close" }).first().click();
  expect(query(page).get("user")).toBeNull();

  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Access" }).click();
  await page.reload();
  await expect(page.getByRole("group", { name: "View" }).getByRole("button", { name: "Access" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Search users")).toHaveValue(me);

  await page.goto("/admin/users?user=999999999");
  await expect.poll(() => query(page).get("user")).toBeNull();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the canvas keeps its zoom, position, selected note and open thread", async ({ page }) => {
  // TEST-TT-057-04 verifies REQ-TT-057-04.
  const res = await seed.api.post(`/api/projects/${seed.project.id}/notes`, { data: { text: "Talk about pricing", x: 100, y: 100 } });
  const made = (await res.json()) as { id: number };
  await page.goto(`/p/${seed.project.slug}/canvas`);
  const card = page.getByRole("article").filter({ hasText: "Talk about pricing" });
  await expect(card).toBeVisible();
  // Pan right and down first, so the note stays in view after zooming in around the middle.
  const box = (await page.getByRole("region", { name: "Canvas" }).boundingBox())!;
  await page.mouse.move(box.x + 700, box.y + 500);
  await page.mouse.down();
  await page.mouse.move(box.x + 950, box.y + 700, { steps: 5 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByLabel("Zoom level")).toHaveText("156%");
  const before = (await card.boundingBox())!;
  expect(before.x).toBeGreaterThan(box.x);

  await card.click();
  await expect(card).toHaveAttribute("data-selected", "true");
  await expect.poll(() => query(page).get("note")).toBe(String(made.id));
  await page.reload();
  await expect(page.getByLabel("Zoom level")).toHaveText("156%");
  const after = (await card.boundingBox())!;
  expect(Math.round(after.x)).toBe(Math.round(before.x));
  expect(Math.round(after.y)).toBe(Math.round(before.y));
  await expect(card).toHaveAttribute("data-selected", "true");

  await card.hover();
  await card.getByRole("button", { name: "Comments", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("region", { name: "Comments" })).toBeVisible();
  await expect.poll(() => query(page).get("thread")).toBe(String(made.id));
  await page.reload();
  await expect(page.getByRole("dialog").getByRole("region", { name: "Comments" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto(`/p/${seed.project.slug}/canvas?note=999999999&thread=999999999`);
  await expect(card).toBeVisible();
  await expect.poll(() => query(page).get("note")).toBeNull();
  expect(query(page).get("thread")).toBeNull();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the analytics list behind a number, and a task opened from it, are open again after a reload", async ({ page }) => {
  // TEST-TT-057-05 verifies REQ-TT-057-05.
  await page.goto(`/p/${seed.project.slug}/analytics`);
  await page.getByRole("button", { name: /^Throughput/ }).click();
  const list = page.getByRole("region", { name: "Tasks behind this number" });
  await expect(list).toContainText("Ship the exporter");
  await page.reload();
  await expect(list).toContainText("Ship the exporter");
  await list.getByRole("button", { name: /Ship the exporter/ }).click();
  await expect(dialogTitled(page, /Ship the exporter/)).toBeVisible();
  await page.reload();
  await expect(dialogTitled(page, /Ship the exporter/)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(list).toBeVisible();
});
