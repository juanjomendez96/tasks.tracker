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

test("the task dialog takes almost the whole screen", async ({ page }) => {
  await board(page);
  await card(page, "Release v0.0.1").click();
  const box = await page.getByRole("dialog").boundingBox();
  expect(box!.width).toBeGreaterThan(1250); // viewport is 1440 wide
  expect(box!.height).toBeGreaterThan(780); // and 900 high
});

test("the right side stays in view while the left side scrolls", async ({ page }) => {
  const long = Array.from({ length: 80 }, (_, i) => `Line ${i + 1} of a long description.`).join("\n\n");
  await seed.task("A very long task", Object.keys(seed.columns)[0], { description: long });
  await board(page);
  await card(page, "A very long task").click();
  const dialog = page.getByRole("dialog");
  const rail = dialog.getByRole("complementary");
  await expect(rail.getByText("Properties")).toBeInViewport();

  await page.mouse.move(400, 500);
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 700);
  await expect(dialog.getByText("Line 80 of a long description.")).toBeInViewport();
  await expect(rail.getByText("Properties")).toBeInViewport();
  await evidence(page, "task-dialog-scrolled");
});

test("a task opens with everything on one screen: keys, output, pull requests, links and history", async ({ page }) => {
  await board(page);
  await card(page, "Release v0.0.1").click();
  const dialog = page.getByRole("dialog");

  await expect(dialog.getByRole("heading", { name: /Release v0\.0\.1/ })).toBeVisible();
  // The key sits in the rail on the right, not above the title.
  await expect(dialog.getByRole("complementary").getByRole("button", { name: /^Task key .*-001\./ })).toBeVisible();
  await expect(dialog.getByText("changelog written")).toBeVisible();
  await expect(dialog.getByRole("link", { name: /acme\/app#1/ })).toBeVisible();
  await expect(dialog.getByText("Is blocked by", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /-002 Show output in the task dialog/ })).toBeVisible();

  // The rail on the right: who made it and what happened to it.
  const rail = dialog.getByRole("complementary");
  await expect(rail.getByText("Pull requests")).toBeVisible();
  await expect(rail.getByText("You", { exact: true }).first()).toBeVisible();
  await expect(rail.getByText("Created the task")).toBeVisible();
  await expect(rail.getByText(/Marked as is blocked by/)).toBeVisible();
  await evidence(page, "task-dialog");
});

test("every part is edited in place: click it, change it, no edit mode", async ({ page }) => {
  const id = await seed.task("Plan the next release", Object.keys(seed.columns)[0]);
  await board(page);
  await card(page, "Plan the next release").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);

  // title
  await dialog.getByRole("button", { name: /^Title:/ }).click();
  await dialog.getByLabel("Title", { exact: true }).fill("Plan the 0.1 release");
  await dialog.getByLabel("Title", { exact: true }).press("Enter");
  await expect(dialog.getByRole("heading", { name: /Plan the 0\.1 release/ })).toBeVisible();

  // description and output
  await dialog.getByRole("button", { name: /^Description\. Click to edit/ }).click();
  await dialog.getByLabel("Description", { exact: true }).fill("Decide **scope** first.");
  await evidence(page, "task-dialog-editing-description");
  await dialog.getByRole("button", { name: "Save description" }).click();
  await expect(dialog.locator("strong", { hasText: "scope" })).toBeVisible();
  await dialog.getByRole("button", { name: /^Output\. Click to edit/ }).click();
  await dialog.getByLabel("Output", { exact: true }).fill("Decided to ship on **Friday**.");
  await dialog.getByRole("button", { name: "Save output" }).click();
  await expect(dialog.locator("strong", { hasText: "Friday" })).toBeVisible();

  // badges: priority, column, tag, due date
  await dialog.getByLabel("Priority", { exact: true }).selectOption("high");
  await dialog.getByLabel("Column", { exact: true }).selectOption({ label: Object.keys(seed.columns)[2] });
  await dialog.getByRole("button", { name: "Tag", exact: true }).click();
  await dialog.getByLabel("Tag", { exact: true }).fill("planning");
  await dialog.getByLabel("Tag", { exact: true }).press("Enter");
  await dialog.getByLabel("Due date").fill("2030-01-15");

  // pull request and a link, both saved at once
  await dialog.getByLabel("Pull request link").fill("https://github.com/acme/app/pull/7");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await dialog.getByRole("button", { name: "Add link" }).click();
  await dialog.locator('select:has(option[value="caused_by"])').selectOption("caused_by");
  await dialog.getByLabel("…this task (search by title)").fill("Release");
  await dialog.getByRole("button", { name: /Release v0\.0\.1/ }).click();
  await expect(dialog.getByRole("button", { name: "Remove link to Release v0.0.1" })).toBeVisible();
  await expect(dialog.getByText("Is caused by", { exact: true })).toBeVisible();

  // everything reached the server, and the history says so
  await expect
    .poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).priority)
    .toBe("high");
  const saved = await (await seed.api.get(`/api/tasks/${id}`)).json();
  expect(saved).toMatchObject({
    title: "Plan the 0.1 release",
    description: "Decide **scope** first.",
    output: "Decided to ship on **Friday**.",
    tags: ["planning"],
    due_date: "2030-01-15",
    pull_requests: ["https://github.com/acme/app/pull/7"],
  });
  await evidence(page, "task-dialog-edited");

  // The rail shows the two latest changes; the rest lives in the full history.
  const rail = dialog.getByRole("complementary");
  await expect(rail.getByText("Marked as is caused by")).toBeVisible();
  await expect(rail.getByText("Created the task")).toBeHidden();
  await rail.getByRole("button", { name: /View full history/ }).click();
  const history = page.getByRole("dialog", { name: "Task history" });
  await expect(history.getByText("Created the task")).toBeVisible();
  await expect(history.getByText(/Edited .*title/)).toBeVisible();
  await expect(history.getByText(/Moved from/)).toBeVisible();
  await evidence(page, "task-history");
  await history.getByRole("button", { name: "Close" }).click();

  const back = await (await seed.api.get(`/api/tasks/${releaseId}/links`)).json();
  expect(back.some((l: { kind: string; other: { id: number } }) => l.kind === "causes" && l.other.id === id)).toBe(true);
});

test("deleting a task asks for confirmation first", async ({ page }) => {
  const id = await seed.task("Throwaway task", Object.keys(seed.columns)[0]);
  await board(page);
  await card(page, "Throwaway task").click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete task" }).click();
  await expect(page.getByRole("dialog", { name: /Delete .* “Throwaway task”\?/ })).toBeVisible();
  await evidence(page, "task-delete-confirmation");
  await page.getByRole("button", { name: "Cancel" }).last().click();
  expect((await seed.api.get(`/api/tasks/${id}`)).ok()).toBe(true);
});

test("tasks are numbered per project and found by their key", async ({ page }) => {
  const task = await (await seed.api.get(`/api/tasks/${blockerId}`)).json();
  expect(task.key).toMatch(/^[A-Z0-9]+-002$/);
  await board(page);
  await page.getByPlaceholder("Search tasks").fill(task.key.toLowerCase());
  await expect(card(page, "Show output in the task dialog")).toBeVisible();
  await expect(card(page, "Write the changelog")).toBeHidden();
});

test("a link to a task opens it from the ?task= deep link", async ({ page }) => {
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${blockerId}`);
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Show output in the task dialog" })).toBeVisible();
  await expect(page.getByRole("dialog").getByText(/^blocks$/i).first()).toBeVisible();
});
