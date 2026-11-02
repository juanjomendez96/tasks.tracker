import { type Page, expect, test } from "@playwright/test";
import { createPerson, retire } from "../auth";
import { type Seed, evidence, seedProject, sessionApi } from "../helpers";

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("roadmap");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const board = (page: Page) => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);

test("the Start property edits in place with one PATCH of only start_date", async ({ page }) => {
  // TEST-TT-010-03 verifies REQ-TT-010-03.
  const id = await seed.task("Plan the release", "Todo", { due_date: "2026-12-20" });
  await board(page);
  await page.getByText("Plan the release", { exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  const rail = dialog.getByRole("complementary");
  await expect(rail.getByText("Start", { exact: true })).toBeVisible();
  await expect(rail.getByText("Due", { exact: true })).toBeVisible();

  const patches: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().includes(`/api/tasks/${id}`) && patches.push(r.postData() ?? ""));
  await dialog.getByLabel("Start date", { exact: true }).fill("2026-12-05");
  await expect(rail.getByText("Dec 5, 2026")).toBeVisible();
  expect(patches).toEqual([JSON.stringify({ start_date: "2026-12-05" })]);
  await expect.poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).start_date).toBe("2026-12-05");
  await expect(dialog.getByText(/Set the start date to 2026-12-05/)).toBeVisible();
  await evidence(page, "task-dialog-start-date");

  await dialog.getByRole("button", { name: "Clear start date" }).click();
  await expect.poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).start_date).toBeNull();
  // a start after the due date is refused and shows the reason
  await dialog.getByLabel("Start date", { exact: true }).fill("2026-12-30");
  await expect(dialog.getByText(/start date 2026-12-30 is after the due date 2026-12-20/)).toBeVisible();
});

test("project admins pick a milestone in the dialog, everyone else only reads it", async ({ page, browser }) => {
  // TEST-TT-010-09 verifies REQ-TT-010-09.
  const made = await (await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name: "v0.3.0", target_date: "2026-12-24" } })).json();
  const id = await seed.task("Cut the release", "Todo");
  await board(page);
  await page.getByText("Cut the release", { exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  const picker = dialog.getByLabel("Milestone", { exact: true });
  await expect(picker).toBeVisible();

  const patches: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().includes(`/api/tasks/${id}`) && patches.push(r.postData() ?? ""));
  await picker.selectOption({ label: "v0.3.0 · Dec 24, 2026" });
  await expect(dialog.getByRole("complementary").locator("span.truncate", { hasText: "v0.3.0" })).toBeVisible();
  expect(patches).toEqual([JSON.stringify({ milestone_id: made.id })]);
  await expect.poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).milestone?.name).toBe("v0.3.0");
  await expect(dialog.getByText("Moved to milestone “v0.3.0”")).toBeVisible();
  await evidence(page, "task-dialog-milestone");

  const admin = await sessionApi();
  const editor = await createPerson(admin);
  try {
    await seed.api.post(`/api/projects/${seed.project.id}/members`, { data: { username: editor.username, role: "editor" } });
    const context = await browser.newContext({ storageState: editor.storageState, viewport: { width: 1440, height: 900 } });
    const theirs = await context.newPage();
    await theirs.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
    await theirs.getByText("Cut the release", { exact: true }).first().click();
    const rail = theirs.getByRole("dialog").getByRole("complementary");
    await expect(rail.getByText("v0.3.0 · Dec 24, 2026")).toBeVisible();
    await expect(theirs.getByRole("dialog").getByLabel("Milestone", { exact: true })).toHaveCount(0);
    await evidence(theirs, "task-dialog-milestone-read-only");
    await context.close();
  } finally {
    await retire(admin, editor);
    await admin.dispose();
  }
});
