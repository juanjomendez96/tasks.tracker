import { type APIRequestContext, type Browser, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-048: the account menu holds the account and administration pages in groups, the sidebar keeps
// daily work, and following the menu never asks to sign in again.

let seed: Seed;
let admin: APIRequestContext;
let auditor: Person;
let user: Person;

test.beforeAll(async () => {
  seed = await seedProject("user menu");
  admin = await sessionApi();
  auditor = await createPerson(admin, "auditor");
  user = await createPerson(admin, "user");
  for (const p of [auditor, user]) {
    const added = await seed.api.post(`/api/projects/${seed.project.id}/members`, {
      data: { username: p.username, role: "editor" },
    });
    expect(added.ok()).toBeTruthy();
  }
  await seed.task("Move the admin pages into the account menu", "To Do", { priority: "high", tags: ["ui"] });
  await seed.task("Stop the re-login prompt", "In Progress", { priority: "urgent", tags: ["auth"] });
});

test.afterAll(async () => {
  await retire(admin, auditor, user);
  await admin.dispose();
  await seed.cleanup();
});

/** A browser as one of the people; the run account (an application admin) without one. */
async function open(browser: Browser, person?: Person) {
  const context = await browser.newContext({
    ...(person ? { storageState: person.storageState } : {}),
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
    reducedMotion: "reduce", // screenshots never catch the menu halfway through popping in
  });
  return { context, page: await context.newPage() };
}

const board = (page: Page) => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
const trigger = (page: Page) => page.getByRole("button", { name: /^Account and theme: / });
const menu = (page: Page) => page.getByRole("menu").first();
const signInPage = (page: Page) => page.getByRole("heading", { name: "Sign in" });
const workspace = (page: Page) => page.getByRole("navigation", { name: "Sections" });

/** The menu's own groups (not the Mode radios inside Appearance), by name and in order. */
async function expectGroups(page: Page, names: string[]) {
  const groups = menu(page).locator(":scope > [role=group]");
  await expect(groups).toHaveCount(names.length);
  for (const [i, name] of names.entries()) await expect(groups.nth(i)).toHaveAccessibleName(name);
}

const PAGES = [
  { item: "Password and sign-in", url: /\/settings\/security$/, data: "/api/tokens" },
  { item: "Administration", url: /\/admin\/users$/, data: "/api/users" },
  { item: "Security events", url: /\/admin\/security-events$/, data: "/api/security-events" },
] as const;

test("following every item of the account menu, going back and reloading never asks to sign in again", async ({ browser }) => {
  // TEST-TT-048-02 verifies REQ-TT-048-02.
  const { context, page } = await open(browser);
  const refused: string[] = [];
  page.on("response", (r) => {
    if (r.status() === 401) refused.push(r.url());
  });
  const followAll = async () => {
    for (const p of PAGES) {
      await trigger(page).click();
      const loaded = page.waitForResponse((r) => new URL(r.url()).pathname === p.data);
      await menu(page).getByRole("menuitem", { name: p.item }).click();
      await expect(page).toHaveURL(p.url);
      await loaded;
      await expect(page.getByRole("heading", { name: p.item, level: 1 })).toBeVisible();
      await page.goBack();
      await expect(page.getByText("Stop the re-login prompt")).toBeVisible();
      await page.reload();
      await expect(page.getByText("Stop the re-login prompt")).toBeVisible();
      await expect(trigger(page)).toBeVisible();
    }
    expect(refused).toEqual([]);
    await expect(signInPage(page)).toHaveCount(0);
  };

  await board(page);
  await followAll();

  // Another stack on the same host (cookies are per host, not per port) signs in: an older one sets
  // `tt_session`, a newer one its own `tt_session_<tag>`. Neither ends this stack's session.
  const url = new URL(page.url()).origin.replace(/:\d+$/, ":1");
  await context.addCookies([
    { name: "tt_session", value: "from-another-stack", url },
    { name: "tt_session_0badc0de", value: "from-a-third-stack", url },
  ]);
  await followAll();
  await context.close();
});

test("an admin finds Administration and Security events in the account menu, grouped, and not in the sidebar", async ({ browser }) => {
  // TEST-TT-048-03 verifies REQ-TT-048-03; TEST-TT-048-04 verifies REQ-TT-048-04.
  const { context, page } = await open(browser);
  await board(page);
  await expect(workspace(page).getByRole("link")).toHaveText(["Home", "Personal", "All ideas", "Claude sessions"]);

  await trigger(page).click();
  const m = menu(page);
  await expect(m).toContainText(runAccount().username);
  await expect(m).toContainText("Application admin");
  // The groups, in order, then Sign out last.
  await expectGroups(page, ["Account", "Administration", "Appearance"]);
  await expect(m.getByRole("menuitem")).toHaveText([
    "Password and sign-in",
    "Administration",
    "Security events",
    /^Theme: /,
    "Sign out",
  ]);
  await expect(m.getByRole("group", { name: "Mode" }).getByRole("menuitemradio")).toHaveText(["Light", "Dark", "System"]);
  await evidence(page, "user-menu-admin");
  // TEST-TT-078-01 verifies REQ-TT-078-01: the item is Administration, and no item is called Users.
  await expect(m.getByRole("menuitem", { name: "Users" })).toHaveCount(0);
  await evidence(page, "tt078-menu-administration");

  await m.getByRole("menuitem", { name: "Administration" }).click();
  await expect(page.getByRole("heading", { name: "Administration", level: 1 })).toBeVisible();
  await trigger(page).click();
  await menu(page).getByRole("menuitem", { name: "Security events" }).click();
  await expect(page.getByRole("heading", { name: "Security events", level: 1 })).toBeVisible();
  await context.close();
});

test("an auditor gets Security events only, and a plain user no Administration at all", async ({ browser }) => {
  // TEST-TT-048-03 verifies REQ-TT-048-03.
  const a = await open(browser, auditor);
  await board(a.page);
  await expect(workspace(a.page).getByRole("link")).toHaveText(["Home", "Personal", "All ideas", "Claude sessions"]);
  await trigger(a.page).click();
  await expectGroups(a.page, ["Account", "Administration", "Appearance"]);
  await expect(menu(a.page).getByRole("menuitem")).toHaveText(["Password and sign-in", "Security events", /^Theme: /, "Sign out"]);
  await menu(a.page).getByRole("menuitem", { name: "Security events" }).click();
  await expect(a.page.getByRole("heading", { name: "Security events", level: 1 })).toBeVisible();
  await a.context.close();

  const u = await open(browser, user);
  await board(u.page);
  await expect(workspace(u.page).getByRole("link")).toHaveText(["Home", "Personal", "All ideas", "Claude sessions"]);
  await trigger(u.page).click();
  await expectGroups(u.page, ["Account", "Appearance"]);
  await expect(menu(u.page)).not.toContainText("Administration");
  await expect(menu(u.page).getByRole("menuitem")).toHaveText(["Password and sign-in", /^Theme: /, "Sign out"]);
  await evidence(u.page, "user-menu-user");
  await menu(u.page).getByRole("menuitem", { name: "Password and sign-in" }).click();
  await expect(u.page).toHaveURL(/\/settings\/security$/);
  await expect(u.page.getByRole("heading", { name: "Password and sign-in", level: 1 })).toBeVisible();
  await u.context.close();
});

test("the theme submenu applies and saves a theme, and names the current one", async ({ browser }) => {
  // TEST-TT-048-04 verifies REQ-TT-048-04.
  const { context, page } = await open(browser, user);
  await board(page);
  await trigger(page).click();
  const sub = menu(page).getByRole("menuitem", { name: /^Theme: / });
  await expect(sub).toHaveText("Theme: Soft studio");
  await sub.click();
  const themes = page.getByRole("group", { name: "Theme" }).getByRole("menuitemradio");
  await expect(themes).toHaveCount(8);
  await evidence(page, "user-menu-themes");
  await page.getByRole("menuitemradio", { name: "Forest" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-preset", "forest");
  await expect.poll(async () => ((await (await user.api.get("/api/me/preferences")).json()) as { theme: string }).theme).toBe("forest");
  await expect(sub).toHaveText("Theme: Forest");
  await context.close();
});

test("in the collapsed rail the menu opens beside it and works with the keyboard alone", async ({ browser }) => {
  // TEST-TT-048-05 verifies REQ-TT-048-05.
  await user.api.patch("/api/me/preferences", { data: { theme: "studio", mode: "light" } });
  const { context, page } = await open(browser, user);
  await board(page);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  const rail = (await page.getByRole("complementary", { name: "Sidebar" }).boundingBox())!;
  await page.mouse.move(rail.x + 700, rail.y + 300); // away from the rail, so it does not peek

  await trigger(page).focus();
  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeVisible();
  const box = (await menu(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(rail.x + rail.width - 1);
  await expect(menu(page).getByRole("menuitem", { name: "Password and sign-in" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const sub = menu(page).getByRole("menuitem", { name: /^Theme: / });
  await expect(sub).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const themes = page.getByRole("group", { name: "Theme" });
  await expect(themes.getByRole("menuitemradio", { name: "Soft studio" })).toBeFocused();
  for (const label of ["Night shift", "Drafting table", "High contrast", "Warm", "Forest", "Ocean"]) {
    await page.keyboard.press("ArrowDown");
    await expect(themes.getByRole("menuitemradio", { name: label })).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-preset", "ocean");
  await evidence(page, "user-menu-rail-themes");
  await page.keyboard.press("ArrowLeft"); // closes the submenu, back on its trigger
  await expect(themes).toBeHidden();
  await expect(sub).toBeFocused();
  await expect(sub).toHaveText("Theme: Ocean");
  await page.keyboard.press("ArrowDown"); // the mode radios
  await expect(menu(page).getByRole("menuitemradio", { name: "Light" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page).getByRole("menuitemradio", { name: "Dark" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await evidence(page, "user-menu-rail-keyboard");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();
  await context.close();
});

test("the open account page is marked in the menu and on its button", async ({ browser }) => {
  // TEST-TT-048-06 verifies REQ-TT-048-06.
  const { context, page } = await open(browser);
  await board(page);
  await expect(trigger(page)).not.toHaveAttribute("aria-current", "page");
  for (const p of PAGES) {
    await trigger(page).click();
    await menu(page).getByRole("menuitem", { name: p.item }).click();
    await expect(page).toHaveURL(p.url);
    await expect(trigger(page)).toHaveAttribute("aria-current", "page");
    await expect(trigger(page)).toHaveAttribute("title", new RegExp(`${p.item}$`));
    await trigger(page).click();
    await expect(menu(page).getByRole("menuitem", { name: p.item })).toHaveAttribute("aria-current", "page");
    await expect(menu(page).locator('[aria-current="page"]')).toHaveCount(1);
    if (p.item === "Administration") await evidence(page, "user-menu-active-page");
    await page.keyboard.press("Escape");
  }
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(trigger(page)).toHaveAttribute("aria-current", "page"); // the rail shows it too
  await page.mouse.move(900, 400); // away from the rail, so it does not peek
  await trigger(page).click();
  await expect(menu(page).getByRole("menuitem", { name: "Security events" })).toHaveAttribute("aria-current", "page");
  await evidence(page, "user-menu-admin-rail");
  await context.close();
});
