import { type APIRequestContext, type Locator, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-064: Home, all of my work at a glance. It took over My work (TT-041): every task assigned to me
// plus my personal tasks. TT-065 added My numbers and Ideas and Claude; TT-066 laid it out again: a
// "Needs attention" strip, My tasks as dense rows with one Filters button, and a side column. TT-068 put
// My numbers, Ideas and Claude and Recent activity in cards under My tasks, leaving My projects at the side.

let seed: Seed;
let admin: APIRequestContext;
let owner: Person; // admin of a second project where the run account is only a reviewer
let other: { id: number; slug: string; name: string };
let personal: { id: number; slug: string };
const mine: number[] = []; // personal tasks this file made, deleted afterwards
const sessions: string[] = []; // Claude sessions this file started, ended afterwards
let ship: number;
let finished: number;
let openIdea: number;
let promoted: number;

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test.beforeAll(async () => {
  admin = await sessionApi();
  seed = await seedProject("at a glance");
  const me = runAccount();
  ship = await seed.task("Ship the importer", "Todo", { assignee_id: me.id, due_date: day(-2) });
  await seed.task("Someone else's chore", "Todo");
  // Done this week (TT-065): My numbers counts it, before Done gets a rule.
  finished = await seed.task("Write the release notes", "Todo", { assignee_id: me.id });
  expect((await seed.api.post(`/api/tasks/${finished}/move`, { data: { column_id: seed.columns["Done"] } })).ok()).toBeTruthy();
  // A column rule on Done: the My tasks picker marks it (TT-056).
  const view = await (await seed.api.get(`/api/projects/${seed.project.id}/boards/${seed.boardSlug}`)).json();
  const rules = { output: { columns: [seed.columns["Done"]], value: null } };
  expect((await seed.api.put(`/api/boards/${view.board.id}/rules`, { data: { rules } })).ok()).toBeTruthy();

  // My ideas (TT-065): one open, one turned into a task.
  const idea = async (title: string) =>
    (await (await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title } })).json()).id as number;
  openIdea = await idea("Offline mode for the importer");
  promoted = await idea("Nightly export");
  expect((await seed.api.post(`/api/ideas/${promoted}/promote`, { data: { board_id: view.board.id } })).ok()).toBeTruthy();
  // What Claude is running for me (TT-065): a session and its agent.
  const start = async (data: Record<string, unknown>) => {
    const r = await seed.api.post("/api/sessions", { data });
    expect(r.ok(), await r.text()).toBeTruthy();
    sessions.push(data.external_session_id as string);
  };
  const external = `e2e-home-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await start({ external_session_id: external, project_id: seed.project.id, title: "Importer retries", git_branch: "fix/importer-retries" });
  await start({ external_session_id: `${external}-agent`, parent_session_id: external, agent_type: "general-purpose" });

  personal = await (await seed.api.get("/api/me/personal")).json();
  const add = async (title: string, extra: Record<string, unknown> = {}) => {
    const r = await seed.api.post("/api/tasks", { data: { project_id: personal.id, title, ...extra } });
    expect(r.ok(), await r.text()).toBeTruthy();
    const id = (await r.json()).id as number;
    mine.push(id);
    return id;
  };
  await add("Renew the certificate", { due_date: day(3) });
  const old = await add("Old chore");
  const pview = await (await seed.api.get(`/api/projects/${personal.id}/boards/board`)).json();
  const done = pview.columns.find((c: { is_done: boolean }) => c.is_done).id;
  await seed.api.post(`/api/tasks/${old}/move`, { data: { column_id: done } });

  // A project where I was an editor, got a task, and am now a reviewer: the row stays, unmovable.
  owner = await createPerson(admin);
  other = await (
    await admin.post("/api/projects", { data: { name: `E2E reviewed ${Date.now().toString(36)}`, first_admin_username: owner.username } })
  ).json();
  await owner.api.post(`/api/projects/${other.id}/members`, { data: { username: me.username, role: "editor" } });
  const review = (
    await (await owner.api.post("/api/tasks", { data: { project_id: other.id, title: "Review the contract", assignee_id: me.id } })).json()
  ).id;
  await owner.api.patch(`/api/projects/${other.id}/members/${me.id}`, { data: { role: "reviewer" } });
  // Someone else changes my task and mentions me: Recent activity shows both.
  await owner.api.patch(`/api/tasks/${review}`, { data: { description: "Clause 7 needs a second look." } });
  await owner.api.post(`/api/tasks/${review}/comments`, { data: { body: `@${me.username} can you check clause 7?` } });
});

test.afterAll(async () => {
  for (const id of mine) await seed.api.delete(`/api/tasks/${id}`);
  for (const ref of sessions.reverse()) await seed.api.post(`/api/sessions/${ref}/end`, { data: {} });
  await owner.api.delete(`/api/projects/${other.id}`);
  await seed.cleanup();
  await retire(admin, owner);
});

const row = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`^Open \\S+ ${title}$`) });
const block = (page: Page, name: string | RegExp) => page.getByRole("region", { name });
const tile = (page: Page, name: string) => block(page, "Needs attention").getByRole("button", { name: new RegExp(`^${name}: \\d+$`) });

/** Every change and mention, also those behind "Show more". */
async function everything(recent: Locator) {
  const more = recent.getByRole("button", { name: /^Show \d+ more$/ });
  if (await more.isVisible()) await more.click();
}

test("the sidebar opens Home and the Personal board, which is not among the projects", async ({ page }) => {
  // TEST-TT-041-15 verifies REQ-TT-041-15; TEST-TT-064-11 verifies REQ-TT-064-11.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const workspace = page.getByRole("navigation", { name: "Sections" });
  await expect(workspace.getByRole("link")).toHaveText(["Home", "Personal", "All ideas", "Claude sessions"]);
  await expect(page.getByRole("link", { name: "My work" })).toHaveCount(0);
  const projects = page.getByRole("navigation", { name: "Projects" });
  await expect(projects.getByRole("link", { name: seed.project.name })).toBeVisible();
  await expect(projects.getByRole("link", { name: "Personal" })).toHaveCount(0);
  await page.getByRole("link", { name: "Personal", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${personal.slug}/b/board`));
  await expect(page.getByRole("heading", { name: "Personal" })).toBeVisible();
  await expect(page.getByText("Renew the certificate")).toBeVisible();
  await expect(page.getByText("Only you can see this project")).toBeVisible();
  await page.mouse.move(900, 700);
  await page.reload(); // no hover left on the sidebar for the screenshot
  await expect(page.getByText("Renew the certificate")).toBeVisible();
  await evidence(page, "personal-board");

  // The collapsed rail has Home as an icon, first in Workspace.
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(workspace.getByRole("link").first()).toHaveAccessibleName("Home");
  await workspace.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(workspace.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Expand sidebar" }).click();

  // ⌘K offers Home, not My work.
  await page.getByRole("button", { name: "Jump to…" }).click();
  const palette = page.getByRole("dialog", { name: "Jump to" });
  await palette.getByRole("combobox").fill("home");
  await expect(palette.getByRole("option", { name: "Home", exact: true })).toBeVisible();
  await palette.getByRole("combobox").fill("my work");
  await expect(palette.getByRole("option", { name: "My work" })).toHaveCount(0);
});

test("/ is Home: the strip, My tasks, the cards under it and My projects beside, each linking to where the work is", async ({ page }) => {
  // TEST-TT-064-10 verifies REQ-TT-064-10; TEST-TT-066-01 verifies REQ-TT-066-01; TEST-TT-068-01 verifies REQ-TT-068-01.
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/); // no redirect to a board (D1)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    new RegExp(`^Good (morning|afternoon|evening), ${escape(runAccount().username)}$`),
  );
  await expect(page.getByRole("button", { name: "New personal task" })).toBeVisible();
  await expect(page.getByRole("button", { name: "New idea" })).toBeVisible();
  const blocks = page.getByRole("main").getByRole("region");
  // Reading order: the three cards come after My tasks, My projects last.
  await expect(blocks).toHaveText([/Overdue/, /^My tasks/, /^My numbers/, /^Ideas and Claude/, /^Recent activity/, /^My projects/]);

  // Side by side on a wide screen: My tasks is the wider column; the side column, at most 360px, holds
  // only My projects; the cards sit under My tasks, in the main column.
  const tasks = (await block(page, "My tasks").boundingBox())!;
  const aside = page.getByRole("complementary", { name: "At a glance" });
  const side = (await aside.boundingBox())!;
  expect(side.x).toBeGreaterThan(tasks.x + tasks.width);
  expect(side.width).toBeLessThanOrEqual(360);
  expect(tasks.width).toBeGreaterThan(side.width);
  await expect(aside.getByRole("region")).toHaveText([/^My projects/]);
  const projectsBox = (await block(page, "My projects").boundingBox())!;
  expect(projectsBox.y).toBeLessThan(tasks.y + tasks.height); // beside My tasks, not under it
  for (const name of ["My numbers", "Ideas and Claude", "Recent activity"]) {
    const card = (await block(page, name).boundingBox())!;
    expect(card.y).toBeGreaterThanOrEqual(tasks.y + tasks.height);
    expect(card.x).toBeGreaterThanOrEqual(tasks.x - 1);
    expect(card.x + card.width).toBeLessThanOrEqual(tasks.x + tasks.width + 1);
    // A bordered card like My tasks.
    expect(await block(page, name).evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("1px");
  }
  const strip = (await block(page, "Needs attention").boundingBox())!;
  expect(strip.y + strip.height).toBeLessThanOrEqual(tasks.y);

  // My projects: the seeded project, with my role and the admin's numbers on one line; the reviewed one without.
  const projects = block(page, "My projects");
  const seeded = projects.getByRole("link", { name: new RegExp(escape(seed.project.name)) });
  await expect(seeded).toContainText("admin");
  await expect(seeded).toContainText(/\d+ done in 30 days/);
  const reviewed = projects.getByRole("link", { name: new RegExp(escape(other.name)) });
  await expect(reviewed).toContainText("reviewer");
  await expect(reviewed).not.toContainText("done in 30 days");
  await expect(reviewed).toContainText("Not opened yet");

  // Recent activity: the owner's change and mention of my task, on one timeline.
  const recent = block(page, "Recent activity");
  await everything(recent);
  await expect(recent.getByRole("link", { name: /Edited description/ })).toBeVisible();
  await expect(recent.getByRole("link", { name: /mentioned you/ })).toBeVisible();
  await expect(block(page, "Ideas and Claude")).toContainText("Importer retries");
  await page.setViewportSize({ width: 1440, height: 1500 }); // the cards under My tasks in the picture
  await page.mouse.move(900, 10);
  await evidence(page, "home-cards");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.waitForTimeout(500); // colour transitions finish before the screenshot
  await evidence(page, "home-cards-dark");
  await page.emulateMedia({ colorScheme: "light" });

  // A change opens the task on its board.
  await recent.getByRole("link", { name: /Edited description/ }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${other.slug}/b/board\\?task=\\d+`));
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Title: Review the contract/ })).toBeVisible();
  await page.keyboard.press("Escape");

  // Back on Home, the visit counts and the task is recently opened.
  await page.goto("/");
  const seen = block(page, "My projects").getByRole("link", { name: new RegExp(escape(other.name)) });
  await expect(seen).not.toContainText("Not opened yet");
  await expect(seen).not.toContainText(/\d+ changes?/);
  await expect(block(page, "Recent activity").getByRole("list", { name: "Recently opened" })).toContainText("Review the contract");

  // A project row opens its board.
  await block(page, "My projects").getByRole("link", { name: new RegExp(escape(seed.project.name)) }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${seed.project.slug}/b/${seed.boardSlug}`));
});

test("a tile of the strip narrows My tasks, kept in the URL", async ({ page }) => {
  // TEST-TT-066-02 verifies REQ-TT-066-02.
  await page.goto("/");
  await expect(row(page, "Renew the certificate")).toBeVisible();
  await tile(page, "Overdue").click();
  await expect(tile(page, "Overdue")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => new URL(page.url()).searchParams.get("attention")).toBe("overdue");
  await expect(row(page, "Ship the importer")).toBeVisible();
  await expect(row(page, "Renew the certificate")).toHaveCount(0);
  await expect(block(page, "My tasks")).toContainText("Showing only: Overdue");

  await page.reload(); // the URL keeps it
  await expect(row(page, "Renew the certificate")).toHaveCount(0);
  await tile(page, "Due this week").click();
  await expect(row(page, "Renew the certificate")).toBeVisible();
  await expect(row(page, "Ship the importer")).toHaveCount(0);
  await tile(page, "Due this week").click(); // again: everything
  await expect(row(page, "Ship the importer")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("attention")).toBeNull();
});

test("My tasks: rows, groups, the Filters popover, opens, moves and adds", async ({ page }) => {
  // TEST-TT-041-14 verifies REQ-TT-041-14; TEST-TT-064-03 verifies REQ-TT-064-03; TEST-TT-066-03 verifies REQ-TT-066-03.
  await page.goto("/");
  const tasks = block(page, "My tasks");
  await expect(row(page, "Ship the importer")).toBeVisible();
  await expect(row(page, "Renew the certificate")).toBeVisible();
  await expect(row(page, "Review the contract")).toBeVisible();
  await expect(page.getByText("Someone else's chore")).toHaveCount(0);
  await expect(page.getByText("Old chore")).toHaveCount(0); // done: hidden unless asked
  await expect(tasks.getByRole("heading", { name: new RegExp(`^${escape(seed.project.name)} › `) })).toBeVisible();
  await expect(tasks.getByRole("heading", { name: /^Personal › / })).toBeVisible();
  // The full filter bar never sits in the page: one button opens it.
  await expect(page.getByLabel("Search tasks")).toHaveCount(0);

  // A reviewer's row has no column picker; mine do, and they mark a column a rule refuses.
  await expect(page.getByLabel("Column of Review the contract")).toHaveCount(0);
  const picker = page.getByLabel("Column of Ship the importer");
  await expect(picker.getByRole("option", { name: "Done (not allowed)" })).toHaveCount(1);
  await picker.selectOption({ label: "In Progress" });
  await expect
    .poll(async () => (await (await seed.api.get(`/api/tasks/${ship}`)).json()).column_id)
    .toBe(seed.columns["In Progress"]);
  await tile(page, "In progress").click();
  await expect(row(page, "Ship the importer")).toBeVisible();
  await tile(page, "In progress").click();

  // Grouping by due date, kept in the URL; the rows then say where each task is.
  await page.getByRole("button", { name: "By due date" }).click();
  await expect(tasks.getByRole("heading", { name: /^Overdue · \d+$/ })).toBeVisible();
  await expect(tasks.getByRole("heading", { name: /^This week · \d+$/ })).toBeVisible();
  await expect(row(page, "Ship the importer")).toContainText(`${seed.project.name} › `);
  expect(new URL(page.url()).searchParams.get("group")).toBe("due");
  await page.getByRole("button", { name: "By project" }).click();

  // The board's filters, in a popover, counted on the button and kept in the URL.
  await tasks.getByRole("button", { name: "Filters", exact: true }).click();
  const popover = page.getByRole("dialog", { name: "Filters" });
  await popover.getByLabel("Search tasks").fill("certificate");
  await expect(row(page, "Ship the importer")).toHaveCount(0);
  await expect(row(page, "Renew the certificate")).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("certificate");
  await popover.getByRole("button", { name: "high" }).click();
  await expect(tasks.getByRole("button", { name: "Filters · 2" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await expect(tasks.getByRole("button", { name: "Filters · 2" })).toBeVisible();
  await tasks.getByRole("button", { name: "Filters · 2" }).click();
  await popover.getByRole("button", { name: "Clear 2 filters" }).click();
  await expect(tasks.getByRole("button", { name: "Filters", exact: true })).toBeVisible();
  await page.mouse.click(5, 5); // a click outside closes it
  await expect(popover).toHaveCount(0);

  // Done tasks when asked.
  await page.getByLabel("Show").selectOption("all");
  await expect(row(page, "Old chore")).toBeVisible();
  await page.getByLabel("Show").selectOption("open");

  // The usual dialog, in place.
  await row(page, "Ship the importer").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: /^Title: Ship the importer/ })).toBeVisible();
  await expect(dialog.getByLabel("Assignee")).toHaveValue(String(runAccount().id));
  expect(new URL(page.url()).pathname).toBe("/");
  await page.keyboard.press("Escape");

  // A new personal task from the header.
  await page.getByRole("button", { name: "New personal task" }).click();
  await page.getByPlaceholder("What do you need to do?").fill("Prepare the 1:1");
  await page.keyboard.press("Enter");
  await expect(row(page, "Prepare the 1:1")).toBeVisible();
  const listed = await (await seed.api.get(`/api/tasks?project=${personal.id}&q=Prepare`)).json();
  expect(listed.map((t: { title: string }) => t.title)).toContain("Prepare the 1:1");
  mine.push(...listed.map((t: { id: number }) => t.id));
});

test("My numbers open the lists behind them", async ({ page }) => {
  // TEST-TT-065-07 verifies REQ-TT-065-07.
  await page.goto("/");
  const numbers = block(page, "My numbers");
  const week = numbers.getByRole("button", { name: /^This week: \d+ finished$/ });
  const count = Number((await week.getAttribute("aria-label"))!.match(/(\d+) finished/)![1]);
  expect(count).toBeGreaterThanOrEqual(1);
  await week.click();
  const list = block(page, "Finished, this week");
  await expect(list.getByRole("link")).toHaveCount(count); // the number is the list's length
  await expect(list.getByRole("link", { name: /Write the release notes/ })).toHaveAttribute(
    "href",
    `/p/${seed.project.slug}/b/${seed.boardSlug}?task=${finished}`,
  );
  expect(new URL(page.url()).searchParams.get("numbers")).toMatch(/^week:\d{4}-\d{2}-\d{2}$/);
  await page.goBack(); // Back closes the list
  await expect(list).toHaveCount(0);

  await numbers.getByRole("button", { name: /^My lead time/ }).click();
  await expect(block(page, /^Lead time sample/)).toContainText("Write the release notes");
  await numbers.getByRole("button", { name: /^Ideas turned into tasks/ }).click();
  const ideas = block(page, /^Ideas turned into tasks/);
  await expect(ideas.getByRole("link", { name: /Nightly export/ })).toHaveAttribute("href", `/ideas?idea=${promoted}`);
  await expect(ideas).toContainText(`#${promoted}`);
  await ideas.getByRole("button", { name: "Close the list" }).click();
  await expect(ideas).toHaveCount(0);
});

test("Ideas and Claude: my open ideas open their dialog; Claude's sessions link to Sessions", async ({ page }) => {
  // TEST-TT-065-08 verifies REQ-TT-065-08.
  await page.goto("/");
  const ideasClaude = block(page, "Ideas and Claude");
  const ideas = ideasClaude.getByRole("list", { name: "My open ideas" });
  const mineIdea = ideas.getByRole("link", { name: /Offline mode for the importer/ });
  await expect(mineIdea).toContainText(`#${openIdea}`);
  await expect(mineIdea).toContainText("New"); // its status badge
  await expect(ideas).not.toContainText("Nightly export"); // turned into tasks: not open
  const all = ideasClaude.getByRole("link", { name: /^All my ideas/ });
  await expect(all).toHaveAttribute("href", `/ideas?inventor=${encodeURIComponent(runAccount().username)}`);

  const claude = ideasClaude.getByRole("list", { name: "Claude, running now" });
  const running = claude.getByRole("link", { name: /Importer retries/ });
  await expect(running).toContainText(seed.project.name);
  await expect(running).toContainText("fix/importer-retries");
  await expect(running).toHaveAttribute("href", /^\/sessions\?session=\d+$/);
  await expect(claude.getByRole("link", { name: /Agent: general-purpose/ })).toBeVisible();
  await expect(ideasClaude.getByRole("link", { name: "Sessions" })).toHaveAttribute("href", "/sessions");

  await mineIdea.click();
  await expect(page).toHaveURL(new RegExp(`/ideas\\?idea=${openIdea}$`));
  await expect(page.getByRole("dialog", { name: "Idea details" })).toBeVisible();
  await page.goBack();
  await all.click();
  await expect(page).toHaveURL(/\/ideas\?inventor=/);
  await expect(page.getByText("Offline mode for the importer")).toBeVisible();
});

test("a new account sees the empty states, the weekly chart as one line", async ({ browser }) => {
  // TEST-TT-065-08 verifies REQ-TT-065-08 (empty states); TEST-TT-068-03 verifies REQ-TT-068-03.
  const person = await createPerson(admin);
  const context = await browser.newContext({ storageState: person.storageState, viewport: { width: 1440, height: 900 } });
  try {
    const page = await context.newPage();
    await page.goto("/");
    await expect(block(page, "My tasks")).toContainText("You're all caught up.");
    await expect(block(page, "Ideas and Claude")).toContainText("You have no open ideas.");
    await expect(block(page, "Ideas and Claude")).toContainText("Claude isn't running anything for you.");
    // Every week at 0: one line instead of an empty chart (TT-068).
    const numbers = block(page, "My numbers");
    await expect(numbers.getByText("Nothing finished in the last 5 weeks", { exact: true })).toBeVisible();
    await expect(numbers.getByRole("list", { name: "Finished per week" })).toHaveCount(0);
    await expect(numbers.getByRole("button", { name: /^My lead time/ })).toBeVisible();
    for (const name of ["Overdue", "Due today", "Due this week", "In progress", "Blocked"])
      await expect(tile(page, name)).toHaveAccessibleName(`${name}: 0`);
  } finally {
    await context.close();
    await retire(admin, person);
  }
});

test("an old My work link lands on Home with its query", async ({ page }) => {
  // TEST-TT-064-12 verifies REQ-TT-064-12.
  await page.goto(`/me?task=${ship}&group=due`);
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Title: Ship the importer/ })).toBeVisible();
  const url = new URL(page.url());
  expect(url.pathname).toBe("/");
  expect(url.searchParams.get("task")).toBe(String(ship));
  expect(url.searchParams.get("group")).toBe("due");
  await page.keyboard.press("Escape");
  await expect(block(page, "My tasks").getByRole("heading", { name: /^Overdue · \d+$/ })).toBeVisible();
});
