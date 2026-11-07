import { type APIRequestContext, type Browser, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, seedProject, sessionApi } from "../helpers";

// TT-040: themes and light/dark/system mode in a menu on the user's name, saved on the account.
// The tests use their own account, so the theme they pick never shows up in another test.

const THEMES = ["studio", "night", "drafting", "contrast", "warm", "forest", "ocean", "mono"];
const NEW_THEMES = ["contrast", "warm", "forest", "ocean", "mono"];

let seed: Seed;
let admin: APIRequestContext;
let person: Person;

test.beforeAll(async () => {
  seed = await seedProject("themes");
  admin = await sessionApi();
  person = await createPerson(admin);
  const added = await seed.api.post(`/api/projects/${seed.project.id}/members`, {
    data: { username: person.username, role: "editor" },
  });
  expect(added.ok()).toBeTruthy();
  await seed.task("Pick a theme from the user menu", "To Do", { priority: "high", tags: ["ui", "themes"] });
  await seed.task("Check every preset for contrast", "In Progress", { priority: "urgent", tags: ["a11y"] });
  await seed.task("Save the choice on the account", "Done", { priority: "medium" });
  await seed.task("Follow the system setting", "To Do", { priority: "low" });
});

test.afterAll(async () => {
  await retire(admin, person);
  await admin.dispose();
  await seed.cleanup();
});

async function open(browser: Browser, init?: { preset: string; mode: string }) {
  const context = await browser.newContext({
    storageState: person.storageState,
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
    reducedMotion: "reduce", // screenshots never catch a card or the menu halfway through popping in
  });
  if (init)
    await context.addInitScript(([preset, mode]) => {
      localStorage.setItem("preset", preset);
      localStorage.setItem("mode", mode);
    }, [init.preset, init.mode]);
  const page = await context.newPage();
  return { context, page };
}

const board = (page: Page) => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
const trigger = (page: Page) => page.getByRole("button", { name: `Account and theme: ${person.username}` });
const menu = (page: Page) => page.getByRole("menu").first(); // the account menu, not the theme submenu
const html = (page: Page) => page.locator("html");
const saved = async () => (await (await person.api.get("/api/me/preferences")).json()) as { theme: string; mode: string };
/** The themes sit in a submenu of the account menu since TT-048 ("Theme: <name>"). */
const themeGroup = (page: Page) => page.getByRole("group", { name: "Theme" });
async function openThemes(page: Page) {
  await menu(page).getByRole("menuitem", { name: /^Theme: / }).click();
  await expect(themeGroup(page)).toBeVisible();
}

test("the user button opens one menu with the account, every theme, the modes, Password and sign-in and Sign out", async ({ browser }) => {
  // TEST-TT-040-01 verifies REQ-TT-040-01; TEST-TT-040-02 verifies REQ-TT-040-02.
  const { context, page } = await open(browser);
  await board(page);
  await expect(trigger(page)).toBeVisible();
  await expect(trigger(page)).toContainText(person.username);
  // the old theme row is gone
  await expect(page.getByLabel("Colour theme")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^(Dark|Light) mode$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);

  await trigger(page).click();
  await expect(menu(page)).toContainText(person.username);
  await expect(menu(page)).toContainText("User");
  const modes = menu(page).getByRole("group", { name: "Mode" }).getByRole("menuitemradio");
  await expect(modes).toHaveText(["Light", "Dark", "System"]);
  await expect(menu(page).getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "true");
  await expect(menu(page).getByRole("menuitem", { name: "Password and sign-in" })).toBeVisible();
  await expect(menu(page).getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  await openThemes(page);
  const themes = themeGroup(page).getByRole("menuitemradio");
  await expect(themes).toHaveCount(8);
  await evidence(page, "user-menu");

  for (const [i, id] of THEMES.entries()) {
    await themes.nth(i).click();
    await expect(html(page)).toHaveAttribute("data-preset", id);
    await expect(themes.nth(i)).toHaveAttribute("aria-checked", "true");
  }
  await expect.poll(async () => (await saved()).theme).toBe("mono");

  await menu(page).getByRole("menuitem", { name: "Password and sign-in" }).click();
  await expect(page).toHaveURL(/\/settings\/security$/);
  await expect(page.getByRole("heading", { name: "Password and sign-in" })).toBeVisible();
  await context.close();
});

test("Light and Dark set the mode, and System, the default, follows the browser live", async ({ browser }) => {
  // TEST-TT-040-03 verifies REQ-TT-040-03.
  expect((await saved()).mode).toBe("system");
  const { context, page } = await open(browser);
  await board(page);
  await expect(html(page)).toHaveAttribute("data-preset", "mono"); // the account's choice
  await expect(html(page)).not.toHaveClass(/\bdark\b/);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).toHaveClass(/\bdark\b/); // no reload
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html(page)).not.toHaveClass(/\bdark\b/);

  await trigger(page).click();
  await menu(page).getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(html(page)).toHaveClass(/\bdark\b/);
  await menu(page).getByRole("menuitemradio", { name: "Light" }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html(page)).not.toHaveClass(/\bdark\b/);
  await menu(page).getByRole("menuitemradio", { name: "System" }).click();
  await expect(html(page)).toHaveClass(/\bdark\b/);
  await expect.poll(async () => (await saved()).mode).toBe("system");
  await context.close();
});

test("the choice survives a reload, follows the account to a new browser and paints the sign-in page", async ({ browser }) => {
  // TEST-TT-040-08 verifies REQ-TT-040-08.
  const first = await open(browser);
  await board(first.page);
  await trigger(first.page).click();
  await openThemes(first.page);
  await themeGroup(first.page).getByRole("menuitemradio", { name: "Forest" }).click();
  await menu(first.page).getByRole("menuitemradio", { name: "Dark" }).click();
  // Saved before the reload, as a person would wait: a reload in the same instant aborts the request.
  await expect.poll(saved).toEqual({ theme: "forest", mode: "dark" });
  await first.page.keyboard.press("Escape");
  await first.page.reload();
  await expect(html(first.page)).toHaveAttribute("data-preset", "forest");
  await expect(html(first.page)).toHaveClass(/\bdark\b/);
  await expect.poll(saved).toEqual({ theme: "forest", mode: "dark" });

  // A browser that has never seen this account: the account's choice wins once it loads.
  const second = await open(browser, { preset: "studio", mode: "light" });
  await board(second.page);
  await expect(html(second.page)).toHaveAttribute("data-preset", "forest");
  await expect(html(second.page)).toHaveClass(/\bdark\b/);
  await expect(second.page.getByText("Pick a theme from the user menu")).toBeVisible();
  await evidence(second.page, "board-forest-dark");

  // Each new preset on a board, light and dark, as the account sets it (and the cache disagrees).
  for (const id of NEW_THEMES)
    for (const mode of ["light", "dark"]) {
      expect((await person.api.patch("/api/me/preferences", { data: { theme: id, mode } })).ok()).toBeTruthy();
      await second.page.reload();
      await expect(html(second.page)).toHaveAttribute("data-preset", id);
      if (mode === "dark") await expect(html(second.page)).toHaveClass(/\bdark\b/);
      else await expect(html(second.page)).not.toHaveClass(/\bdark\b/);
      await expect(second.page.getByText("Pick a theme from the user menu")).toBeVisible();
      await evidence(second.page, `board-${id}-${mode}`);
    }
  await Promise.all([first.context.close(), second.context.close()]);

  // Signed out, the page still paints the theme this browser used last.
  const signedOut = await browser.newContext({ storageState: { cookies: [], origins: [] }, colorScheme: "light" });
  await signedOut.addInitScript(() => {
    localStorage.setItem("preset", "ocean");
    localStorage.setItem("mode", "dark");
  });
  const page = await signedOut.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(html(page)).toHaveAttribute("data-preset", "ocean");
  await expect(html(page)).toHaveClass(/\bdark\b/);
  await signedOut.close();
});

test("in the collapsed rail the menu opens beside the initials, by pointer and by keyboard", async ({ browser }) => {
  // TEST-TT-040-09 verifies REQ-TT-040-09.
  await person.api.patch("/api/me/preferences", { data: { theme: "studio", mode: "light" } });
  const { context, page } = await open(browser);
  await board(page);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  const rail = (await page.getByRole("complementary", { name: "Sidebar" }).boundingBox())!;
  await page.mouse.move(rail.x + 700, rail.y + 300); // away from the rail, so it does not peek
  await expect(trigger(page)).not.toContainText(person.username); // initials only
  expect((await trigger(page).textContent())!.trim()).toMatch(/^[A-Z]{1,2}$/);

  await trigger(page).click();
  const box = (await menu(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(rail.x + rail.width - 1); // beside the rail, not under it
  await openThemes(page);
  await themeGroup(page).getByRole("menuitemradio", { name: "Ocean" }).click();
  await expect(html(page)).toHaveAttribute("data-preset", "ocean");
  // resting on the open menu does not peek the rail open (which would move the menu)
  await page.waitForTimeout(300);
  expect((await menu(page).boundingBox())!.x).toBeCloseTo(box.x, 0);
  await evidence(page, "user-menu-rail");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();

  await page.mouse.move(rail.x + 700, rail.y + 300);
  // Keyboard only: Enter opens, the arrows move (ArrowRight into the theme submenu, TT-048), Enter
  // picks, Escape closes back on the trigger.
  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeVisible();
  await expect(menu(page).getByRole("menuitem", { name: "Password and sign-in" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page).getByRole("menuitem", { name: /^Theme: / })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(themeGroup(page).getByRole("menuitemradio", { name: "Soft studio" })).toBeFocused();
  // Radix moves the focus a moment after each key, so wait for it as a person would.
  const labels = ["Soft studio", "Night shift", "Drafting table", "High contrast", "Warm", "Forest", "Ocean", "Mono"];
  for (const label of labels.slice(1)) {
    await page.keyboard.press("ArrowDown");
    await expect(themeGroup(page).getByRole("menuitemradio", { name: label })).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(html(page)).toHaveAttribute("data-preset", "mono");
  await expect(themeGroup(page).getByRole("menuitemradio", { name: "Mono" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();
  await context.close();
});

test("Sign out from the menu signs the person out", async ({ browser }) => {
  // TEST-TT-040-09 verifies REQ-TT-040-09 (last: it ends this account's session).
  const { context, page } = await open(browser);
  await board(page);
  await trigger(page).click();
  await menu(page).getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await context.close();
});
