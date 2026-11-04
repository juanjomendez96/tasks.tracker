import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("sidebar");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const board = (page: Page) => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
const sidebar = (page: Page) => page.getByRole("complementary", { name: "Sidebar" });
const brand = (page: Page) => sidebar(page).locator("p", { hasText: /^Tasks Tracker$/ });
const projectLink = (page: Page) => sidebar(page).getByRole("link", { name: seed.project.name });

test("on a phone the sidebar starts collapsed, opens over the page and closes after navigating", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await board(page);

  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await expect(brand(page)).toBeHidden();
  const collapsedWidth = await sidebar(page).evaluate((el) => el.getBoundingClientRect().width);
  expect(collapsedWidth).toBeLessThan(80);
  await evidence(page, "sidebar-phone-collapsed");

  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expect(projectLink(page)).toBeVisible();
  await evidence(page, "sidebar-phone-open");

  // The main area keeps its width: the open sidebar floats over it.
  const mainWidth = await page.locator("main").evaluate((el) => el.getBoundingClientRect().width);
  expect(mainWidth).toBeGreaterThan(300);

  await sidebar(page).getByRole("link", { name: "All ideas" }).click();
  await expect(page).toHaveURL(/\/ideas$/);
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
});

test("on a desktop the sidebar collapses to icons and remembers it", async ({ page }) => {
  await board(page);
  await expect(projectLink(page)).toBeVisible();

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(brand(page)).toBeHidden();
  // Projects stay reachable by their initial.
  await expect(sidebar(page).getByRole("link", { name: seed.project.name })).toBeVisible();
  await evidence(page, "sidebar-desktop-collapsed");

  await page.reload();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expect(brand(page)).toBeVisible();
});

test("on a desktop the collapsed sidebar opens over the page while hovered, and stays collapsed", async ({ page }) => {
  // TEST-TT-029-05 verifies REQ-TT-029-05.
  await board(page);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(brand(page)).toBeHidden();
  const mainX = async () => page.locator("main").evaluate((el) => el.getBoundingClientRect().x);
  const before = await mainX();
  const name = sidebar(page).getByText(seed.project.name, { exact: true });
  await expect(name).toBeHidden();

  // the pointer leaves after collapsing, then comes back to rest on the rail
  const rail = (await sidebar(page).boundingBox())!;
  await page.mouse.move(rail.x + 600, rail.y + 200);
  await page.waitForTimeout(300);
  await expect(name).toBeHidden();
  await page.mouse.move(rail.x + rail.width / 2, rail.y + 200);
  await expect(name).toBeVisible();
  await expect(brand(page)).toBeVisible();
  expect(await mainX()).toBe(before);
  await page.waitForTimeout(200);
  await evidence(page, "sidebar-hover-open");

  await page.mouse.move(rail.x + 600, rail.y + 200);
  await expect(name).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await expect(sidebar(page).getByText(seed.project.name, { exact: true })).toBeHidden();
});
