import { type APIRequestContext, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-041: the Personal board and My work (every task assigned to me plus my personal tasks).

let seed: Seed;
let admin: APIRequestContext;
let owner: Person; // admin of a second project where the run account is only a reviewer
let other: { id: number; slug: string };
let personal: { id: number; slug: string };
const mine: number[] = []; // personal tasks this file made, deleted afterwards
let ship: number;
let review: number;

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

test.beforeAll(async () => {
  admin = await sessionApi();
  seed = await seedProject("my-work");
  const me = runAccount();
  ship = await seed.task("Ship the importer", "Todo", { assignee_id: me.id, due_date: day(-2) });
  await seed.task("Someone else's chore", "Todo");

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
  const view = await (await seed.api.get(`/api/projects/${personal.id}/boards/board`)).json();
  const done = view.columns.find((c: { is_done: boolean }) => c.is_done).id;
  await seed.api.post(`/api/tasks/${old}/move`, { data: { column_id: done } });

  // A project where I was an editor, got a task, and am now a reviewer: the card stays, unmovable.
  owner = await createPerson(admin);
  other = await (
    await admin.post("/api/projects", { data: { name: `E2E reviewed ${Date.now().toString(36)}`, first_admin_username: owner.username } })
  ).json();
  await owner.api.post(`/api/projects/${other.id}/members`, { data: { username: me.username, role: "editor" } });
  review = (
    await (await owner.api.post("/api/tasks", { data: { project_id: other.id, title: "Review the contract", assignee_id: me.id } })).json()
  ).id;
  await owner.api.patch(`/api/projects/${other.id}/members/${me.id}`, { data: { role: "reviewer" } });
});

test.afterAll(async () => {
  for (const id of mine) await seed.api.delete(`/api/tasks/${id}`);
  await owner.api.delete(`/api/projects/${other.id}`);
  await seed.cleanup();
  await retire(admin, owner);
});

const card = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`^Open \\S+ ${title}$`) });

test("the sidebar opens My work and the Personal board, which is not among the projects", async ({ page }) => {
  // TEST-TT-041-15 verifies REQ-TT-041-15.
  await page.goto("/");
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

  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.getByRole("link", { name: "My work" })).toBeVisible();
  await page.getByRole("link", { name: "My work" }).click();
  await expect(page).toHaveURL(/\/me$/);
  await page.getByRole("button", { name: "Expand sidebar" }).click();
});

test("My work lists my tasks by project and board, filters, opens, moves and adds", async ({ page }) => {
  // TEST-TT-041-14 verifies REQ-TT-041-14.
  await page.goto("/me");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "My work" })).toBeVisible();
  await expect(card(page, "Ship the importer")).toBeVisible();
  await expect(card(page, "Renew the certificate")).toBeVisible();
  await expect(card(page, "Review the contract")).toBeVisible();
  await expect(page.getByText("Someone else's chore")).toHaveCount(0);
  await expect(page.getByText("Old chore")).toHaveCount(0); // done: hidden unless asked
  await expect(main.getByRole("heading", { name: seed.project.name })).toBeVisible();
  await expect(main.getByRole("heading", { name: "Personal" })).toBeVisible();
  await evidence(page, "my-work");

  // A reviewer's card has no column picker; mine do.
  await expect(page.getByLabel("Column of Review the contract")).toHaveCount(0);
  await page.getByLabel("Column of Ship the importer").selectOption({ label: "In Progress" });
  await expect
    .poll(async () => (await (await seed.api.get(`/api/tasks/${ship}`)).json()).column_id)
    .toBe(seed.columns["In Progress"]);

  // Grouping by due date, kept in the URL.
  await page.getByRole("button", { name: "By due date" }).click();
  await expect(main.getByRole("heading", { name: "Overdue" })).toBeVisible();
  await expect(main.getByRole("heading", { name: "This week" })).toBeVisible();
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

  // The usual dialog.
  await card(page, "Ship the importer").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: /^Title: Ship the importer/ })).toBeVisible();
  await expect(dialog.getByLabel("Assignee")).toHaveValue(String(runAccount().id));
  await page.keyboard.press("Escape");

  // Quick add into the personal project.
  await page.getByRole("button", { name: "New personal task" }).click();
  await page.getByPlaceholder("What do you need to do?").fill("Prepare the 1:1");
  await page.keyboard.press("Enter");
  await expect(card(page, "Prepare the 1:1")).toBeVisible();
  const listed = await (await seed.api.get(`/api/tasks?project=${personal.id}&q=Prepare`)).json();
  expect(listed.map((t: { title: string }) => t.title)).toContain("Prepare the 1:1");
  mine.push(...listed.map((t: { id: number }) => t.id));
  void review;
});
