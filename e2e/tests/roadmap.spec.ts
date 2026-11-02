import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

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
