import { type APIRequestContext, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-046: ⌘K finds tasks, ideas, boards and pages, within the person's access.

let seed: Seed;
let admin: APIRequestContext;
let stranger: Person; // no access to the seeded project
let owner: Person; // admin of a second project where the run account is only an editor
let other: { id: number; slug: string; name: string };
let taskId: number;
let taskKey: string;
const word = `lantern${Math.random().toString(36).slice(2, 7)}`; // unique across workers and runs

test.beforeAll(async () => {
  admin = await sessionApi();
  seed = await seedProject("search");
  taskId = await seed.task(`Retry the ${word} deliveries`, "Todo", { priority: "high" });
  taskKey = (await (await seed.api.get(`/api/tasks/${taskId}`)).json()).key;
  await seed.task(`Document ${word} retries`, "Todo");
  const idea = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: `Glowing ${word}s idea` } });
  expect(idea.ok(), await idea.text()).toBeTruthy();
  stranger = await createPerson(admin);

  owner = await createPerson(admin);
  other = await (
    await admin.post("/api/projects", { data: { name: `E2E search other ${word}`, first_admin_username: owner.username } })
  ).json();
  await owner.api.post(`/api/projects/${other.id}/members`, { data: { username: runAccount().username, role: "editor" } });
});

test.afterAll(async () => {
  await owner.api.delete(`/api/projects/${other.id}`);
  await seed.cleanup();
  await retire(admin, stranger, owner);
});

async function openPalette(page: Page) {
  await expect(page.getByRole("button", { name: "Jump to…" })).toBeVisible(); // the shortcut is listening
  const palette = page.getByRole("dialog", { name: "Jump to" });
  // A page still settling (the first load redirects) can miss the very first key press.
  await expect(async () => {
    if (!(await palette.isVisible())) await page.keyboard.press("ControlOrMeta+k");
    await expect(palette).toBeVisible({ timeout: 1000 });
  }).toPass();
  return palette;
}

test("typing finds a task by title and Enter opens its dialog on its board", async ({ page }) => {
  // TEST-TT-046-07 verifies REQ-TT-046-07
  await page.goto("/");
  const palette = await openPalette(page);
  await palette.getByRole("combobox").fill(`${word} deliv`);
  const row = palette.getByRole("option", { name: new RegExp(`Retry the ${word} deliveries`) });
  await expect(row).toBeVisible();
  await expect(row).toContainText(taskKey);
  await expect(row).toContainText(`${seed.project.name} › `);
  await expect(palette.getByText("Tasks", { exact: true })).toBeVisible();
  await palette.getByRole("combobox").fill(word);
  await expect(palette.getByRole("option", { name: new RegExp(`Glowing ${word}s idea`) })).toBeVisible();
  await expect(palette.getByText("Ideas", { exact: true })).toBeVisible();
  await evidence(page, "search-palette-results");

  await palette.getByRole("combobox").fill(`${word} deliv`);
  await expect(palette.getByRole("option").first()).toContainText(`Retry the ${word} deliveries`);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/p/${seed.project.slug}/b/${seed.boardSlug}`));
  const dialog = page.getByRole("dialog", { name: "Task details" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(`Retry the ${word} deliveries`).first()).toBeVisible();
});

test("a task key in any spelling is the first result, and an idea opens its dialog", async ({ page }) => {
  // TEST-TT-046-07 verifies REQ-TT-046-07
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const [prefix, number] = taskKey.split("-");
  for (const q of [taskKey, `${prefix.toLowerCase()}${number}`, String(Number(number))]) {
    const palette = await openPalette(page);
    await palette.getByRole("combobox").fill(q);
    await expect(palette.getByRole("option").first()).toContainText(`Retry the ${word} deliveries`);
    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();
  }

  const palette = await openPalette(page);
  await palette.getByRole("combobox").fill(`glowing ${word}`);
  await expect(palette.getByRole("option").first()).toContainText(`Glowing ${word}s idea`);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/p/${seed.project.slug}/ideas`));
  await expect(page.getByRole("dialog", { name: "Idea details" })).toBeVisible();
});

test("someone without access to the project finds nothing from it", async ({ browser }) => {
  // TEST-TT-046-07 verifies REQ-TT-046-07
  const answer = await (await stranger.api.get(`/api/search?q=${word}`)).json();
  expect(answer).toEqual({ tasks: [], ideas: [] });

  const context = await browser.newContext({ storageState: stranger.storageState, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto("/");
  const palette = await openPalette(page);
  await palette.getByRole("combobox").fill(word);
  await expect(palette.getByText("No match.")).toBeVisible();
  await expect(palette.getByRole("option", { name: new RegExp(word) })).toHaveCount(0);
  // A plain user is offered neither Administration nor Security events (TEST-TT-046-09 verifies REQ-TT-046-09).
  await palette.getByRole("combobox").fill("administration");
  await expect(palette.getByRole("option", { name: "Administration" })).toHaveCount(0);
  await palette.getByRole("combobox").fill("security");
  await expect(palette.getByRole("option", { name: "Security events" })).toHaveCount(0);
  await palette.getByRole("combobox").fill("home");
  await expect(palette.getByRole("option", { name: "Home", exact: true })).toBeVisible();
  await context.close();
});

test("keyboard only with the sidebar collapsed; the empty palette lists Recent for this account", async ({ page }) => {
  // TEST-TT-046-08 verifies REQ-TT-046-08
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  await expect(page.getByRole("dialog", { name: "Task details" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Task details" })).toBeHidden();
  // Someone else's list in the same browser is never shown.
  await page.evaluate(() =>
    localStorage.setItem(
      "tt.recent.someone.else",
      JSON.stringify([{ id: 1, key: "XX-001", title: "Not mine", project_slug: "x", board_slug: "y" }]),
    ),
  );
  const collapse = page.getByRole("button", { name: "Collapse sidebar" });
  if (await collapse.isVisible()) await collapse.click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();

  const palette = await openPalette(page);
  await expect(palette.getByText("Recent", { exact: true })).toBeVisible();
  const recent = palette.getByRole("option").first();
  await expect(recent).toContainText(`Retry the ${word} deliveries`);
  await expect(recent).toHaveAttribute("aria-selected", "true");
  await expect(palette.getByText("Not mine")).toHaveCount(0);
  await evidence(page, "search-palette-empty");

  await page.keyboard.press("ArrowDown");
  await expect(recent).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("ArrowUp");
  await expect(recent).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();

  await page.goto("/");
  const again = await openPalette(page);
  await page.keyboard.type(`${word} deliv`);
  await expect(again.getByRole("option").first()).toContainText(`Retry the ${word} deliveries`);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Task details" })).toBeVisible();
});

test("pages are listed only where the person may open them", async ({ page }) => {
  // TEST-TT-046-09 verifies REQ-TT-046-09
  await page.goto("/");
  const palette = await openPalette(page);
  await palette.getByRole("combobox").fill("roadmap");
  await expect(palette.getByText("Pages", { exact: true })).toBeVisible();
  await palette.getByRole("combobox").fill(`${seed.project.name} roadmap`);
  await expect(palette.getByRole("option", { name: `${seed.project.name} › Roadmap` })).toBeVisible();
  await palette.getByRole("combobox").fill(`${other.name} canvas`);
  await expect(palette.getByRole("option", { name: `${other.name} › Canvas` })).toBeVisible();
  await palette.getByRole("combobox").fill(`${other.name} roadmap`);
  await expect(palette.getByRole("option", { name: `${other.name} › Canvas` })).toHaveCount(0);
  await expect(palette.getByRole("option", { name: `${other.name} › Roadmap` })).toHaveCount(0);
  await palette.getByRole("combobox").fill(`${other.name} analytics`);
  await expect(palette.getByRole("option", { name: `${other.name} › Analytics` })).toHaveCount(0);
  await palette.getByRole("combobox").fill(`${seed.project.name} analytics`);
  await expect(palette.getByRole("option", { name: `${seed.project.name} › Analytics` })).toBeVisible();
  await palette.getByRole("combobox").fill("home");
  await expect(palette.getByRole("option", { name: "Home", exact: true })).toBeVisible();
  await palette.getByRole("combobox").fill("security events");
  await expect(palette.getByRole("option", { name: "Security events" })).toBeVisible(); // the run account is an application admin
  // TEST-TT-078-02 verifies REQ-TT-078-01: the page row is named Administration, and there is no Users row.
  await palette.getByRole("combobox").fill("administration");
  await expect(palette.getByRole("option", { name: "Administration", exact: true })).toBeVisible();
  await palette.getByRole("combobox").fill("users");
  await expect(palette.getByRole("option", { name: "Users", exact: true })).toHaveCount(0);
});
