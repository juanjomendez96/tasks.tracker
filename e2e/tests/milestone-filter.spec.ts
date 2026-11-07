import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-055: filter by milestone on the board and on the roadmap.

let seed: Seed;
let v1: number;

const isoIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

test.beforeAll(async () => {
  seed = await seedProject("milestone filter");
  const made = (name: string, days: number) =>
    seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name, target_date: isoIn(days) } });
  v1 = ((await (await made("v1.0.0", 20)).json()) as { id: number }).id;
  const v2 = ((await (await made("v2.0.0", 60)).json()) as { id: number }).id;
  await seed.task("Ship the login page", "Todo", { milestone_id: v1, due_date: isoIn(5) });
  await seed.task("Write the release notes", "Backlog", { milestone_id: v1 });
  await seed.task("Plan the next big thing", "Todo", { milestone_id: v2, due_date: isoIn(10) });
  await seed.task("Tidy the backlog", "Backlog", { due_date: isoIn(7) });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const board = (page: Page, query = "") => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}${query}`);
const query = (page: Page) => new URL(page.url()).searchParams;

test("the board filters by milestone, keeps it in the URL and saves it in a view", async ({ page }) => {
  // TEST-TT-055-01 verifies REQ-TT-055-01.
  await board(page);
  const select = page.getByLabel("Milestone", { exact: true });
  await expect(select.locator("option")).toHaveText(["Any milestone", "No milestone", "v1.0.0", "v2.0.0"]);
  await select.selectOption({ label: "v1.0.0" });
  await expect.poll(() => query(page).get("milestone")).toBe(String(v1));
  await expect(page.getByText("Ship the login page")).toBeVisible();
  await expect(page.getByText("Write the release notes")).toBeVisible();
  await expect(page.getByText("Plan the next big thing")).toHaveCount(0);
  await expect(page.getByText("Tidy the backlog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Clear 1 filter" })).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Milestone", { exact: true })).toHaveValue(String(v1));
  await expect(page.getByText("Plan the next big thing")).toHaveCount(0);
  await expect(page.getByText("Ship the login page")).toBeVisible();
  await evidence(page, "board-milestone-filter");

  page.once("dialog", (d) => d.accept("Release 1"));
  await page.getByRole("button", { name: "Save as view" }).click();
  await expect(page.getByRole("button", { name: "Release 1", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "All tasks" }).click();
  await expect(page.getByText("Plan the next big thing")).toBeVisible();
  await page.getByRole("button", { name: "Release 1", exact: true }).click();
  await expect(page.getByText("Plan the next big thing")).toHaveCount(0);
  expect(query(page).get("milestone")).toBe(String(v1));

  await page.getByLabel("Milestone", { exact: true }).selectOption("none");
  await expect(page.getByText("Tidy the backlog")).toBeVisible();
  await expect(page.getByText("Ship the login page")).toHaveCount(0);
  await expect(page.getByText("Plan the next big thing")).toHaveCount(0);
});

test("the roadmap filters by milestone and keeps it in the URL", async ({ page }) => {
  // TEST-TT-055-03 verifies REQ-TT-055-03.
  await page.goto(`/p/${seed.project.slug}/roadmap`);
  const rail = page.getByRole("list", { name: "Tasks on the roadmap" });
  await expect(rail.getByRole("button")).toHaveCount(3);
  const select = page.getByRole("combobox", { name: "Milestone" });
  await expect(select.locator("option")).toHaveText(["Any milestone", "No milestone", "v1.0.0", "v2.0.0"]);
  await select.selectOption({ label: "v1.0.0" });
  await expect.poll(() => query(page).get("milestone")).toBe(String(v1));
  await expect(rail.getByRole("button")).toHaveCount(1);
  await expect(rail.getByRole("button", { name: /Ship the login page/ })).toBeVisible();
  await evidence(page, "roadmap-milestone-filter");

  await page.reload();
  await expect(page.getByRole("combobox", { name: "Milestone" })).toHaveValue(String(v1));
  await expect(rail.getByRole("button")).toHaveCount(1);
  await page.getByRole("combobox", { name: "Milestone" }).selectOption("none");
  await expect(rail.getByRole("button")).toHaveCount(1);
  await expect(rail.getByRole("button", { name: /Tidy the backlog/ })).toBeVisible();
});
