import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

let seed: Seed;
let parentId: number;

test.beforeAll(async () => {
  seed = await seedProject("subtasks");
  const columns = Object.keys(seed.columns);
  parentId = await seed.task("Release the importer", columns[1]);
  await seed.task("Write the notes", columns[1], {
    parent_id: parentId,
    priority: "high",
    tags: ["docs"],
    due_date: "2030-01-15",
    pull_requests: ["https://github.com/acme/app/pull/3"],
  });
  await seed.task("Tag the release", columns[columns.length - 1], { parent_id: parentId });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const board = (page: import("@playwright/test").Page, task?: number) =>
  page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}${task ? `?task=${task}` : ""}`);

test("a parent card shows how many subtasks are done", async ({ page }) => {
  await board(page);
  await expect(page.getByLabel("Subtasks: 1 of 2 done")).toBeVisible();
});

test("a subtask is a card of its own that says whose it is", async ({ page }) => {
  await board(page);
  await expect(page.getByText("Write the notes", { exact: true })).toBeVisible();
  await expect(page.getByLabel(/^Subtask of [A-Z0-9]+-001$/)).toHaveCount(2);
  await evidence(page, "board-with-subtasks");
});

test("subtasks are listed, added and opened from the parent's dialog", async ({ page }) => {
  await board(page, parentId);
  const dialog = page.getByRole("dialog");
  const subtasks = dialog.getByRole("region", { name: "Subtasks" });

  // Each row carries what a card shows: priority, due date, tags, indicators.
  const notes = subtasks.getByRole("listitem").filter({ hasText: "Write the notes" });
  await expect(notes.getByLabel("High priority")).toBeVisible();
  await expect(notes.getByText("docs")).toBeVisible();
  await expect(notes.getByText(/Jan 15/)).toBeVisible();
  await expect(notes.getByLabel("1 pull request")).toBeVisible();
  await expect(subtasks.getByRole("button", { name: /Tag the release/ })).toBeVisible();

  // Adding takes a small form, not just a title.
  await subtasks.getByRole("button", { name: "New subtask" }).click();
  await subtasks.getByLabel("New subtask title").fill("Announce it");
  await subtasks.getByLabel("Subtask priority").selectOption("urgent");
  await subtasks.getByLabel("Subtask due date").fill("2030-02-01");
  await subtasks.getByLabel("Subtask tags").fill("comms, launch");
  await subtasks.getByLabel("Subtask description").fill("Post it **everywhere**.");
  await subtasks.getByRole("button", { name: "Add subtask", exact: true }).click();
  await expect(subtasks.getByRole("button", { name: /Announce it/ })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1250 }); // the whole dialog in one shot
  await evidence(page, "task-subtasks");
  await page.setViewportSize({ width: 1440, height: 900 });

  const saved = await (await seed.api.get(`/api/tasks/${parentId}`)).json();
  expect(saved.subtask_count).toBe(3);
  const made = (await (await seed.api.get(`/api/tasks/${parentId}/subtasks`)).json()).find(
    (t: { title: string }) => t.title === "Announce it",
  );
  expect(made).toMatchObject({
    priority: "urgent",
    due_date: "2030-02-01",
    tags: ["comms", "launch"],
    description: "Post it **everywhere**.",
  });

  // Open a subtask: it says whose it is, links back, and cannot have subtasks itself.
  await subtasks.getByRole("button", { name: /Announce it/ }).click();
  await expect(dialog.getByRole("heading", { name: /Announce it/ })).toBeVisible();
  await expect(dialog.getByRole("region", { name: "Subtasks" })).toHaveCount(0);
  await dialog.getByRole("button", { name: /^Subtask of .*Release the importer/ }).click();
  await expect(dialog.getByRole("heading", { name: /Release the importer/ })).toBeVisible();
});
