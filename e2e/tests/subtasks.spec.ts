import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

let seed: Seed;
let parentId: number;

test.beforeAll(async () => {
  seed = await seedProject("subtasks");
  const columns = Object.keys(seed.columns);
  parentId = await seed.task("Release the importer", columns[1]);
  await seed.task("Write the notes", columns[1], { parent_id: parentId });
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

test("subtasks are listed, added and opened from the parent's dialog", async ({ page }) => {
  await board(page, parentId);
  const dialog = page.getByRole("dialog");
  const subtasks = dialog.getByRole("region", { name: "Subtasks" });

  await expect(subtasks.getByRole("button", { name: /Write the notes/ })).toBeVisible();
  await expect(subtasks.getByRole("button", { name: /Tag the release/ })).toBeVisible();

  await subtasks.getByRole("button", { name: "Add subtask" }).click();
  await subtasks.getByLabel("New subtask title").fill("Announce it");
  await subtasks.getByLabel("New subtask title").press("Enter");
  await expect(subtasks.getByRole("button", { name: /Announce it/ })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1250 }); // the whole dialog in one shot
  await evidence(page, "task-subtasks");
  await page.setViewportSize({ width: 1440, height: 900 });

  const saved = await (await seed.api.get(`/api/tasks/${parentId}`)).json();
  expect(saved.subtask_count).toBe(3);

  // Open a subtask: it says whose it is, links back, and cannot have subtasks itself.
  await subtasks.getByRole("button", { name: /Announce it/ }).click();
  await expect(dialog.getByRole("heading", { name: /Announce it/ })).toBeVisible();
  await expect(dialog.getByRole("region", { name: "Subtasks" })).toHaveCount(0);
  await dialog.getByRole("button", { name: /^Subtask of .*Release the importer/ }).click();
  await expect(dialog.getByRole("heading", { name: /Release the importer/ })).toBeVisible();
});
