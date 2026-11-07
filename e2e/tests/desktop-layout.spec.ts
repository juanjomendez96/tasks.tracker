import { expect, test } from "@playwright/test";
import { type Seed, seedProject } from "../helpers";

// The phone layout (TT-052) stays on phones: at a desktop width nothing of it shows.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("desktop layout");
  await seed.task("A desktop card", "Backlog");
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("a desktop shows none of the phone controls and keeps its layout", async ({ page }) => {
  // TEST-TT-052-10 verifies REQ-TT-052-10. TEST-TT-054-03 verifies REQ-TT-054-03.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await expect(page.getByText("A desktop card")).toBeVisible();

  await expect(page.getByRole("navigation", { name: "Columns" })).toHaveCount(0);
  await expect(page.getByLabel(/^Move .* to column$/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Filters/ })).toHaveCount(0);
  await expect(page.getByPlaceholder("Search tasks")).toBeVisible(); // the filter bar is inline
  // Tabs show their names; lanes keep their width.
  await expect(page.getByRole("navigation", { name: "Project" }).getByText("Ideas", { exact: true })).toBeVisible();
  const lane = await page.getByRole("region", { name: "Backlog", exact: true }).boundingBox();
  expect(lane?.width).toBe(280);

  // TEST-TT-054-03 verifies REQ-TT-054-03: the sidebar, no phone top bar.
  await expect(page.getByRole("banner", { name: "Top bar" })).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Sidebar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open menu" })).toHaveCount(0);

  // The task dialog keeps its margins.
  await page.getByText("A desktop card").click();
  const dialog = await page.getByRole("dialog").boundingBox();
  expect(dialog?.x).toBeGreaterThan(0);
  expect(dialog?.y).toBeGreaterThan(0);
});
