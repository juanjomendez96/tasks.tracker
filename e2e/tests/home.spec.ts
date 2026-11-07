import { type APIRequestContext, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-064: Home, all of my work at a glance. It took over My work (TT-041): every task assigned to me
// plus my personal tasks, now Home's To do block, next to My projects and Recent activity.

let seed: Seed;
let admin: APIRequestContext;
let owner: Person; // admin of a second project where the run account is only a reviewer
let other: { id: number; slug: string; name: string };
let personal: { id: number; slug: string };
const mine: number[] = []; // personal tasks this file made, deleted afterwards
let ship: number;

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

test.beforeAll(async () => {
  admin = await sessionApi();
  seed = await seedProject("at a glance");
  const me = runAccount();
  ship = await seed.task("Ship the importer", "Todo", { assignee_id: me.id, due_date: day(-2) });
  await seed.task("Someone else's chore", "Todo");
  // A column rule on Done: the To do picker marks it (TT-056).
  const view = await (await seed.api.get(`/api/projects/${seed.project.id}/boards/${seed.boardSlug}`)).json();
  const rules = { output: { columns: [seed.columns["Done"]], value: null } };
  expect((await seed.api.put(`/api/boards/${view.board.id}/rules`, { data: { rules } })).ok()).toBeTruthy();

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

  // A project where I was an editor, got a task, and am now a reviewer: the card stays, unmovable.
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
  await owner.api.delete(`/api/projects/${other.id}`);
  await seed.cleanup();
  await retire(admin, owner);
});

const card = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`^Open \\S+ ${title}$`) });
const block = (page: Page, name: string) => page.getByRole("region", { name });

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

test("/ is Home: To do, My projects and Recent activity, each linking to where the work is", async ({ page }) => {
  // TEST-TT-064-10 verifies REQ-TT-064-10.
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/); // no redirect to a board (D1)
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  const blocks = page.getByRole("main").getByRole("region");
  await expect(blocks).toHaveText([/^To do/, /^My projects/, /^Recent activity/]);

  // My projects: the seeded project, with my role and the admin's numbers; the reviewed one without.
  const projects = block(page, "My projects");
  const seeded = projects.getByRole("link", { name: new RegExp(seed.project.name) });
  await expect(seeded).toContainText("admin");
  await expect(seeded).toContainText("Done, 30 days");
  const reviewed = projects.getByRole("link", { name: new RegExp(other.name) });
  await expect(reviewed).toContainText("reviewer");
  await expect(reviewed).not.toContainText("Done, 30 days");
  await expect(reviewed).toContainText("Not opened yet");

  // Recent activity: the owner's change and mention of my task.
  const recent = block(page, "Recent activity");
  await expect(recent.getByRole("link", { name: /Edited description/ })).toBeVisible();
  await expect(recent.getByRole("link", { name: /mentioned you/ })).toBeVisible();
  await page.mouse.move(900, 10);
  await evidence(page, "home");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.waitForTimeout(500); // colour transitions finish before the screenshot
  await evidence(page, "home-dark");
  await page.emulateMedia({ colorScheme: "light" });

  // A change opens the task on its board.
  await recent.getByRole("link", { name: /Edited description/ }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${other.slug}/b/board\\?task=\\d+`));
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Title: Review the contract/ })).toBeVisible();
  await page.keyboard.press("Escape");

  // Back on Home, the visit counts and the task is recently opened.
  await page.goto("/");
  await expect(block(page, "My projects").getByRole("link", { name: new RegExp(other.name) })).toContainText(
    "No changes since your last visit",
  );
  await expect(block(page, "Recent activity").getByRole("list", { name: "Recently opened" })).toContainText("Review the contract");

  // A project card opens its board.
  await block(page, "My projects").getByRole("link", { name: new RegExp(seed.project.name) }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${seed.project.slug}/b/${seed.boardSlug}`));
});

test("To do lists my tasks with highlights, groups, filters, opens, moves and adds", async ({ page }) => {
  // TEST-TT-041-14 verifies REQ-TT-041-14; TEST-TT-064-03 verifies REQ-TT-064-03.
  await page.goto("/");
  const todo = block(page, "To do");
  await expect(card(page, "Ship the importer")).toBeVisible();
  await expect(card(page, "Renew the certificate")).toBeVisible();
  await expect(card(page, "Review the contract")).toBeVisible();
  await expect(page.getByText("Someone else's chore")).toHaveCount(0);
  await expect(page.getByText("Old chore")).toHaveCount(0); // done: hidden unless asked
  await expect(todo.getByRole("heading", { name: seed.project.name })).toBeVisible();
  await expect(todo.getByRole("heading", { name: "Personal" })).toBeVisible();

  // Highlights: overdue and due this week, each a link to the task on its board.
  const highlights = todo.getByRole("list", { name: "Highlights" });
  const overdue = highlights.getByRole("listitem").filter({ hasText: "Overdue" });
  await expect(overdue.getByRole("link", { name: /Ship the importer/ })).toHaveAttribute(
    "href",
    `/p/${seed.project.slug}/b/${seed.boardSlug}?task=${ship}`,
  );
  await expect(highlights.getByRole("listitem").filter({ hasText: "Due this week" })).toContainText("Renew the certificate");

  // A reviewer's card has no column picker; mine do, and they mark a column a rule refuses.
  await expect(page.getByLabel("Column of Review the contract")).toHaveCount(0);
  const picker = page.getByLabel("Column of Ship the importer");
  await expect(picker.getByRole("option", { name: "Done (not allowed)" })).toHaveCount(1);
  await picker.selectOption({ label: "In Progress" });
  await expect
    .poll(async () => (await (await seed.api.get(`/api/tasks/${ship}`)).json()).column_id)
    .toBe(seed.columns["In Progress"]);
  await expect(highlights.getByRole("listitem").filter({ hasText: "In progress" })).toContainText("Ship the importer");

  // Grouping by due date, kept in the URL.
  await page.getByRole("button", { name: "By due date" }).click();
  await expect(todo.getByRole("heading", { name: "Overdue" })).toBeVisible();
  await expect(todo.getByRole("heading", { name: "This week" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("group")).toBe("due");
  await page.getByRole("button", { name: "By project" }).click();

  // The board's filters, in the URL.
  await page.getByLabel("Search tasks").fill("certificate");
  await expect(card(page, "Ship the importer")).toHaveCount(0);
  await expect(card(page, "Renew the certificate")).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("certificate");
  await page.getByLabel("Search tasks").fill("");

  // Done tasks when asked.
  await page.getByLabel("Show").selectOption("all");
  await expect(card(page, "Old chore")).toBeVisible();
  await page.getByLabel("Show").selectOption("open");

  // The usual dialog, in place.
  await card(page, "Ship the importer").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: /^Title: Ship the importer/ })).toBeVisible();
  await expect(dialog.getByLabel("Assignee")).toHaveValue(String(runAccount().id));
  expect(new URL(page.url()).pathname).toBe("/");
  await page.keyboard.press("Escape");

  // Quick add into the personal project.
  await page.getByRole("button", { name: "New personal task" }).click();
  await page.getByPlaceholder("What do you need to do?").fill("Prepare the 1:1");
  await page.keyboard.press("Enter");
  await expect(card(page, "Prepare the 1:1")).toBeVisible();
  const listed = await (await seed.api.get(`/api/tasks?project=${personal.id}&q=Prepare`)).json();
  expect(listed.map((t: { title: string }) => t.title)).toContain("Prepare the 1:1");
  mine.push(...listed.map((t: { id: number }) => t.id));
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
  await expect(block(page, "To do").getByRole("heading", { name: "Overdue" })).toBeVisible();
});
