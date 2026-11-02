import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

let seed: Seed;
let releaseId: number;
let blockerId: number;

test.beforeAll(async () => {
  seed = await seedProject("task dialog");
  const columns = Object.keys(seed.columns);
  const doing = columns[1];
  const done = columns[columns.length - 1];
  releaseId = await seed.task("Release v0.0.1", doing, {
    description: "Ship the **first** version.",
    output: "Released as `v0.0.1`.\n\n- changelog written\n- tag pushed",
    pull_requests: ["https://github.com/acme/app/pull/1"],
    tags: ["release"],
  });
  blockerId = await seed.task("Show output in the task dialog", doing);
  await seed.task("Write the changelog", done);
  const link = await seed.api.post(`/api/tasks/${blockerId}/links`, {
    data: { other_id: releaseId, kind: "blocks" },
  });
  expect(link.ok()).toBeTruthy();
});

test.afterAll(async () => {
  await seed.cleanup();
});

const board = (page: Page) => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
const card = (page: Page, title: string) => page.getByText(title, { exact: true }).first();

test("cards show a Blocked chip and indicators for pull requests and output", async ({ page }) => {
  await board(page);
  await expect(card(page, "Release v0.0.1")).toBeVisible();
  await expect(page.getByText("Blocked", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Has output")).toBeVisible();
  await evidence(page, "board-with-blocked-card");
});

test("a task opens read-only with output, pull requests and its inverse link", async ({ page }) => {
  await board(page);
  await card(page, "Release v0.0.1").click();
  const dialog = page.getByRole("dialog");

  await expect(dialog.getByRole("heading", { name: "Release v0.0.1" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Edit" })).toBeVisible();
  await expect(dialog.getByRole("textbox")).toHaveCount(0); // nothing editable while reading
  await expect(dialog.getByText("changelog written")).toBeVisible();
  await expect(dialog.getByRole("link", { name: /acme\/app#1/ })).toBeVisible();
  await expect(dialog.getByText("Is blocked by", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Show output in the task dialog/ })).toBeVisible();

  // The rail on the right: facts, who made it, and what happened to it.
  const rail = dialog.getByRole("complementary");
  await expect(rail.getByText("Pull requests")).toBeVisible();
  await expect(rail.getByText("You", { exact: true }).first()).toBeVisible();
  await expect(rail.getByText("Created the task")).toBeVisible();
  await expect(rail.getByText(/Marked as is blocked by/)).toBeVisible();
  await evidence(page, "task-dialog-read-only");
});

test("editing adds an output, a pull request and a link, then returns to reading", async ({ page }) => {
  const target = await seed.task("Plan the next release", Object.keys(seed.columns)[0]);
  await board(page);
  await card(page, "Plan the next release").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Edit" }).click();

  await dialog.getByLabel("Output").fill("Decided to ship on **Friday**.");
  await dialog.getByLabel("Pull request link").fill("https://github.com/acme/app/pull/7");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();

  await dialog.locator('select:has(option[value="caused_by"])').selectOption("caused_by");
  await dialog.getByLabel("…this task (search by title)").fill("Release");
  await dialog.getByRole("button", { name: /Release v0\.0\.1/ }).click();
  await expect(dialog.getByRole("button", { name: "Remove link to Release v0.0.1" })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1500 }); // the whole form in one shot
  await evidence(page, "task-dialog-edit");
  await page.setViewportSize({ width: 1440, height: 900 });

  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog.getByRole("button", { name: "Edit" })).toBeVisible();
  await expect(dialog.getByText("Friday")).toBeVisible();
  await expect(dialog.getByRole("link", { name: /acme\/app#7/ })).toBeVisible();
  await expect(dialog.getByText("Is caused by", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("complementary").getByText("Edited output, pull requests", { exact: false })).toBeVisible();

  // The link is stored once and reads correctly from the other side.
  const back = await (await seed.api.get(`/api/tasks/${releaseId}/links`)).json();
  expect(back.some((l: { kind: string; other: { id: number } }) => l.kind === "causes" && l.other.id === target)).toBe(true);
});

test("deleting a task asks for confirmation first", async ({ page }) => {
  const id = await seed.task("Throwaway task", Object.keys(seed.columns)[0]);
  await board(page);
  await card(page, "Throwaway task").click();
  await page.getByRole("dialog").getByRole("button", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Delete task" }).first().click();
  await expect(page.getByRole("dialog", { name: /Delete “Throwaway task”\?/ })).toBeVisible();
  await evidence(page, "task-delete-confirmation");
  await page.getByRole("button", { name: "Cancel" }).last().click();
  expect((await seed.api.get(`/api/tasks/${id}`)).ok()).toBe(true);
});

test("a link to a task opens it from the ?task= deep link", async ({ page }) => {
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${blockerId}`);
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Show output in the task dialog" })).toBeVisible();
  await expect(page.getByRole("dialog").getByText(/^blocks$/i).first()).toBeVisible();
});
