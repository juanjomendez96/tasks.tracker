import { type APIRequestContext, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-012: removing people from projects and from the application, and the redesigned screens.

let admin: APIRequestContext;
let alpha: Seed;
let beta: Seed;
const people: Person[] = [];

test.beforeAll(async () => {
  admin = await sessionApi();
  alpha = await seedProject("access-alpha");
  beta = await seedProject("access-beta");
});

test.afterAll(async () => {
  await retire(admin, ...people);
  await alpha.cleanup();
  await beta.cleanup();
  await admin.dispose();
});

async function person(): Promise<Person> {
  const p = await createPerson(admin);
  people.push(p);
  return p;
}

const grant = (seed: Seed, p: Person, role = "editor") =>
  seed.api.post(`/api/projects/${seed.project.id}/members`, { data: { username: p.username, role } });

const roleIn = async (seed: Seed, p: Person) => {
  const members = (await (await seed.api.get(`/api/projects/${seed.project.id}/members`)).json()) as { user_id: number; role: string }[];
  return members.find((m) => m.user_id === p.id)?.role ?? null;
};

const userRow = async (p: Person) => {
  const users = (await (await admin.get("/api/users")).json()) as { id: number; disabled: boolean; removed: boolean }[];
  return users.find((u) => u.id === p.id)!;
};

async function openPanel(page: Page, p: Person) {
  await page.goto("/admin/users");
  await page.getByLabel("Search people").fill(p.username);
  await page.getByRole("button", { name: `Open ${p.username}`, exact: true }).click();
  return page.getByRole("dialog", { name: p.username });
}

test("the people list searches, hides removed accounts and shows each person's projects", async ({ page }) => {
  // TEST-TT-012-09 verifies REQ-TT-012-09.
  const member = await person();
  await grant(alpha, member, "reviewer");
  const gone = await person();
  await admin.patch(`/api/users/${gone.id}`, { data: { disabled: true } });
  expect((await admin.post(`/api/users/${gone.id}/remove`)).ok()).toBeTruthy();

  await page.goto("/admin/users");
  const row = page.getByRole("row", { name: new RegExp(member.username) });
  await expect(row).toContainText(`${alpha.project.name}`);
  await expect(row).toContainText("Reviewer");
  await expect(page.getByRole("row", { name: new RegExp(gone.username) })).toHaveCount(0);

  await page.getByLabel("Search people").fill(member.username);
  await expect(page.getByRole("button", { name: /^Open / })).toHaveCount(1);
  await evidence(page, "users-search");

  await page.getByLabel("Search people").fill(gone.username);
  await expect(page.getByRole("row", { name: new RegExp(gone.username) })).toHaveCount(0);
  await page.getByLabel("Show removed").check();
  await expect(page.getByRole("row", { name: new RegExp(gone.username) })).toContainText("Removed");
});

test("one panel per person holds every account action", async ({ page }) => {
  // TEST-TT-012-10 verifies REQ-TT-012-10.
  const p = await person();
  await page.goto("/admin/users");
  // The row itself carries no action buttons any more.
  await expect(page.getByRole("button", { name: `Reset password of ${p.username}` })).toHaveCount(0);
  const panel = await openPanel(page, p);
  await expect(panel.getByLabel(`Role of ${p.username}`, { exact: true })).toHaveValue("user");
  await expect(panel.getByRole("button", { name: "Reset password" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Reset authenticator" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Disable" })).toBeVisible();
  await expect(panel.getByText("Disable the account first")).toBeVisible();
  await evidence(page, "user-panel");
});

test("a person is added to several projects at once", async ({ page }) => {
  // TEST-TT-012-11 verifies REQ-TT-012-11.
  const p = await person();
  const panel = await openPanel(page, p);
  const add = panel.getByRole("group", { name: "Add to projects" });
  await add.getByLabel(alpha.project.name).check();
  await add.getByLabel(beta.project.name).check();
  await add.getByLabel("Role for the new projects").selectOption("reviewer");
  await add.getByRole("button", { name: "Add to 2 projects" }).click();
  await expect.poll(() => roleIn(alpha, p)).toBe("reviewer");
  await expect.poll(() => roleIn(beta, p)).toBe("reviewer");
  await expect(panel.getByLabel(`Role of ${p.username} in ${alpha.project.name}`)).toHaveValue("reviewer");
  await evidence(page, "user-panel-projects");
});

test("removals ask first: from a project, then disable and remove from the application", async ({ page }) => {
  // TEST-TT-012-08 verifies REQ-TT-012-08.
  const p = await person();
  await grant(alpha, p);
  const panel = await openPanel(page, p);

  await panel.getByRole("button", { name: `Remove ${p.username} from ${alpha.project.name}` }).click();
  let confirm = page.getByRole("dialog", { name: `Remove ${p.username} from ${alpha.project.name}?` });
  await confirm.getByRole("button", { name: "Cancel" }).click();
  expect(await roleIn(alpha, p)).toBe("editor");
  await panel.getByRole("button", { name: `Remove ${p.username} from ${alpha.project.name}` }).click();
  confirm = page.getByRole("dialog", { name: `Remove ${p.username} from ${alpha.project.name}?` });
  await confirm.getByRole("button", { name: "Remove from project" }).click();
  await expect.poll(() => roleIn(alpha, p)).toBeNull();

  await grant(beta, p);
  await panel.getByRole("button", { name: "Disable" }).click();
  await expect.poll(async () => (await userRow(p)).disabled).toBe(true);
  await panel.getByRole("button", { name: "Remove from the application" }).click();
  confirm = page.getByRole("dialog", { name: `Remove ${p.username} from the application?` });
  await expect(confirm).toContainText("every project and board");
  await expect(confirm).toContainText("no project back");
  await evidence(page, "remove-from-application");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  expect((await userRow(p)).removed).toBe(false);
  await panel.getByRole("button", { name: "Remove from the application" }).click();
  await page.getByRole("dialog", { name: `Remove ${p.username} from the application?` }).getByRole("button", { name: "Remove", exact: true }).click();
  await expect.poll(async () => (await userRow(p)).removed).toBe(true);
  expect(await roleIn(beta, p)).toBeNull();
});

test("the Access view grants and removes project roles", async ({ page }) => {
  // TEST-TT-012-12 verifies REQ-TT-012-12.
  const p = await person();
  await page.goto("/admin/users");
  await page.getByRole("button", { name: "Access", exact: true }).click();
  await page.getByLabel("Search people").fill(p.username);
  const cell = page.getByLabel(`Role of ${p.username} in ${alpha.project.name}`);
  await expect(cell).toHaveValue("");
  await cell.selectOption("editor");
  await expect.poll(() => roleIn(alpha, p)).toBe("editor");
  await evidence(page, "users-access-view");
  await cell.selectOption("");
  await page.getByRole("dialog", { name: `Remove ${p.username} from ${alpha.project.name}?` }).getByRole("button", { name: "Remove from project" }).click();
  await expect.poll(() => roleIn(alpha, p)).toBeNull();
});

test("project settings add a member by picking a person", async ({ page }) => {
  // TEST-TT-012-13 verifies REQ-TT-012-13.
  const p = await person();
  await page.goto(`/p/${alpha.project.slug}/settings#members`);
  const add = page.locator("form").filter({ hasText: "Add member" });
  await expect(add.locator(`datalist option[value="${p.username}"]`)).toHaveCount(1);
  await add.getByLabel("Person").fill(p.username);
  await add.getByLabel("Role").selectOption("reviewer");
  await add.getByRole("button", { name: "Add member" }).click();
  await expect(page.getByLabel(`Project role of ${p.username}`)).toHaveValue("reviewer");
  await expect(add.locator(`datalist option[value="${p.username}"]`)).toHaveCount(0);
  await evidence(page, "members-picker");
});

test("controls that would leave no admin are disabled and say why", async ({ page }) => {
  // TEST-TT-012-14 verifies REQ-TT-012-14.
  const me = runAccount();
  await page.goto("/admin/users");
  await page.getByLabel("Search people").fill(me.username);
  await page.getByRole("button", { name: `Open ${me.username}`, exact: true }).click();
  const panel = page.getByRole("dialog", { name: me.username });
  await expect(panel.getByRole("button", { name: "Disable" })).toBeDisabled();
  await expect(panel.getByText("You cannot disable your own account")).toBeVisible();
  // The run account is the only admin of the seeded projects.
  await expect(panel.getByLabel(`Role of ${me.username} in ${alpha.project.name}`)).toBeDisabled();
  await expect(panel.getByRole("button", { name: `Remove ${me.username} from ${alpha.project.name}` })).toBeDisabled();
  await expect(panel.getByText("Only admin of this project").first()).toBeVisible();
  await evidence(page, "user-panel-last-admin");
  await page.keyboard.press("Escape");

  await page.goto(`/p/${alpha.project.slug}/settings#members`);
  await expect(page.getByLabel(`Project role of ${me.username}`)).toBeDisabled();
  await expect(page.getByRole("button", { name: `Remove ${me.username}` })).toBeDisabled();
  await expect(page.getByText("Only admin of this project")).toBeVisible();
});
