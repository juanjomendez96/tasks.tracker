import { type Locator, type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../../helpers";

// Phone navigation (TT-054): a top bar instead of the sidebar's icon rail. Runs on the phone project.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("phone nav");
  await seed.task("A card at full width", "Backlog");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const topBar = (page: Page) => page.getByRole("banner", { name: "Top bar" });
const sidebar = (page: Page) => page.getByRole("complementary", { name: "Sidebar" });

async function atLeast44(control: Locator) {
  const box = await control.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
}

test("a top bar replaces the rail and the page uses the full width", async ({ page }) => {
  // TEST-TT-054-01 verifies REQ-TT-054-01.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await expect(page.getByText("A card at full width")).toBeVisible();

  await expect(topBar(page)).toBeVisible();
  await expect(sidebar(page)).toHaveCount(0); // no rail
  const width = page.viewportSize()!.width;
  const main = await page.locator("main").boundingBox();
  expect(main?.x).toBe(0);
  expect(main?.width).toBe(width);

  const menu = topBar(page).getByRole("button", { name: "Open menu" });
  const search = topBar(page).getByRole("button", { name: "Jump to…" });
  const account = topBar(page).getByRole("button", { name: `Account and theme: ${runAccount().username}` });
  for (const control of [menu, search, account]) await atLeast44(control);
  await evidence(page, "phone-top-bar");

  await search.click();
  await expect(page.getByRole("dialog", { name: "Jump to" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Jump to" })).toHaveCount(0);

  await account.click();
  const accountMenu = page.getByRole("menu");
  await expect(accountMenu.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  const box = await accountMenu.boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(width); // on screen, under the bar
  await page.waitForTimeout(250); // the menu's pop-in has finished
  await evidence(page, "phone-account-menu");
  await page.keyboard.press("Escape");
});

test("the menu opens the sidebar over the page and closes after navigating or a tap outside", async ({ page }) => {
  // TEST-TT-054-02 verifies REQ-TT-054-02.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const menu = topBar(page).getByRole("button", { name: "Open menu" });
  await expect(menu).toHaveAttribute("aria-expanded", "false");

  await menu.click();
  await expect(sidebar(page).getByRole("link", { name: seed.project.name })).toBeVisible();
  await expect(sidebar(page).getByRole("link", { name: "All ideas" })).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  const main = await page.locator("main").boundingBox();
  expect(main?.width).toBe(page.viewportSize()!.width); // the sidebar floats over the page
  await evidence(page, "phone-menu-open");

  await sidebar(page).getByRole("link", { name: "All ideas" }).click();
  await expect(page).toHaveURL(/\/ideas$/);
  await expect(sidebar(page)).toHaveCount(0);

  await menu.click();
  await expect(sidebar(page)).toBeVisible();
  await page.mouse.click(page.viewportSize()!.width - 20, 400); // the backdrop, right of the sidebar
  await expect(sidebar(page)).toHaveCount(0);

  await menu.click();
  await sidebar(page).getByRole("button", { name: "Close menu" }).click();
  await expect(sidebar(page)).toHaveCount(0);
});
