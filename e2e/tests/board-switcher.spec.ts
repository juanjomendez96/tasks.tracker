import { type APIRequestContext, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, seedProject, sessionApi } from "../helpers";

// TT-031: the project header chooses the board from a dropdown instead of a row of tabs.

let seed: Seed;
let admin: APIRequestContext;
let editor: Person;
/** Every board of the seeded project, in board order. */
let boards: { name: string; slug: string }[];

const EXTRA = ["Bugs", "Chores", "Design", "Experiments", "Finance", "Growth", "Hiring", "Infra", "Journal"];

test.beforeAll(async () => {
  seed = await seedProject("board-switcher");
  for (const [i, name] of EXTRA.entries()) {
    const made = await seed.api.post(`/api/projects/${seed.project.id}/boards`, {
      data: { name, color: i % 2 ? "#e5484d" : "#30a46c" },
    });
    expect(made.ok(), await made.text()).toBeTruthy();
  }
  boards = await (await seed.api.get(`/api/projects/${seed.project.id}/boards`)).json();
  expect(boards).toHaveLength(10);
  admin = await sessionApi();
  editor = await createPerson(admin);
  const added = await seed.api.post(`/api/projects/${seed.project.id}/members`, {
    data: { username: editor.username, role: "editor" },
  });
  expect(added.ok()).toBeTruthy();
});

test.afterAll(async () => {
  await retire(admin, editor);
  await admin.dispose();
  await seed.cleanup();
});

const trigger = (page: Page) => page.getByRole("button", { name: /^Board: |^Boards$/ });
const menu = (page: Page) => page.getByRole("menu", { name: "Boards" });
/** Waits for the menu's pop-in to end, so a screenshot shows it settled. */
const settled = (page: Page) => menu(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
const boardUrl = (slug: string) => new RegExp(`/p/${seed.project.slug}/b/${slug}$`);

test("the trigger names the current board, and reads Boards elsewhere", async ({ page }) => {
  // TEST-TT-031-01 verifies REQ-TT-031-01.
  await page.goto(`/p/${seed.project.slug}/b/${boards[1].slug}`);
  await expect(trigger(page)).toHaveAccessibleName(`Board: ${boards[1].name}`);
  await expect(trigger(page)).toContainText(boards[1].name);
  await page.getByRole("link", { name: "Ideas", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${seed.project.slug}/ideas`));
  await expect(trigger(page)).toHaveAccessibleName("Boards");
  await expect(trigger(page)).toHaveText("Boards");
});

test("the menu lists every board in order and checks the current one", async ({ page }) => {
  // TEST-TT-031-02 verifies REQ-TT-031-02.
  await page.goto(`/p/${seed.project.slug}/b/${boards[2].slug}`);
  await trigger(page).click();
  const items = menu(page).getByRole("menuitemradio");
  await expect(items).toHaveText(boards.map((b) => b.name));
  await expect(menu(page).getByRole("menuitemradio", { checked: true })).toHaveText([boards[2].name]);
  await settled(page);
  await evidence(page, "board-switcher");
});

test("picking a board navigates to it, and Back returns", async ({ page }) => {
  // TEST-TT-031-03 verifies REQ-TT-031-03.
  await page.goto(`/p/${seed.project.slug}/b/${boards[0].slug}`);
  await trigger(page).click();
  await menu(page).getByRole("menuitemradio", { name: boards[3].name }).click();
  await expect(page).toHaveURL(boardUrl(boards[3].slug));
  await expect(menu(page)).toHaveCount(0);
  await expect(trigger(page)).toHaveAccessibleName(`Board: ${boards[3].name}`);
  await page.goBack();
  await expect(page).toHaveURL(boardUrl(boards[0].slug));
  await expect(trigger(page)).toHaveAccessibleName(`Board: ${boards[0].name}`);
});

test("New board is offered to project admins only", async ({ page, browser }) => {
  // TEST-TT-031-04 verifies REQ-TT-031-04.
  await page.goto(`/p/${seed.project.slug}/b/${boards[0].slug}`);
  await trigger(page).click();
  await menu(page).getByRole("menuitem", { name: "New board" }).click();
  await expect(page.getByRole("dialog", { name: "New board" })).toBeVisible();

  const context = await browser.newContext({ storageState: editor.storageState, viewport: { width: 1440, height: 900 } });
  const them = await context.newPage();
  await them.goto(`/p/${seed.project.slug}/b/${boards[0].slug}`);
  await trigger(them).click();
  await expect(menu(them).getByRole("menuitemradio")).toHaveCount(boards.length);
  await expect(menu(them).getByRole("menuitem", { name: "New board" })).toHaveCount(0);
  await context.close();
});

test("the menu works with the keyboard", async ({ page }) => {
  // TEST-TT-031-05 verifies REQ-TT-031-05.
  await page.goto(`/p/${seed.project.slug}/b/${boards[0].slug}`);
  await trigger(page).focus();
  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByRole("menuitemradio", { name: boards[0].name })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page).getByRole("menuitemradio", { name: boards[1].name })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(boardUrl(boards[1].slug));
  await expect(trigger(page)).toHaveAccessibleName(`Board: ${boards[1].name}`);

  await trigger(page).focus();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(trigger(page)).toBeFocused();
});

for (const width of [1280, 390]) {
  test(`the header does not scroll sideways with ten boards at ${width} px`, async ({ page }) => {
    // TEST-TT-031-06 verifies REQ-TT-031-06.
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/p/${seed.project.slug}/b/${boards[0].slug}`);
    await expect(page.getByRole("link", { name: "Ideas", exact: true })).toBeAttached();
    const header = page.locator("header").filter({ has: page.getByRole("heading", { name: seed.project.name }) });
    // Nothing in the header can scroll sideways, and the header is no wider than the page.
    const scrolling = await header.evaluate((h) =>
      [h, ...h.querySelectorAll("*")]
        .filter((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.getAttribute("aria-label") ?? el.tagName),
    );
    expect(scrolling).toEqual([]);
    expect(await header.evaluate((h) => h.scrollWidth <= h.clientWidth + 1)).toBe(true);
    for (const name of ["Ideas", "Canvas", "Roadmap", "Analytics"]) {
      await expect(page.getByRole("link", { name, exact: true })).toBeInViewport();
    }
    if (width === 390) {
      await trigger(page).click();
      await expect(menu(page)).toBeInViewport();
      await settled(page);
      await evidence(page, "board-switcher-phone");
    }
  });
}
