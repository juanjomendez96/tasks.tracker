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
  await page.getByLabel("Search users").fill(p.username);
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

  await page.getByLabel("Search users").fill(member.username);
  await expect(page.getByRole("button", { name: /^Open / })).toHaveCount(1);
  await evidence(page, "users-search");

  await page.getByLabel("Search users").fill(gone.username);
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
  await page.getByLabel("Search users").fill(p.username);
  const cell = page.getByLabel(`Role of ${p.username} in ${alpha.project.name}`);
  await expect(cell).toHaveValue("");
  await cell.selectOption("editor");
  await expect.poll(() => roleIn(alpha, p)).toBe("editor");
  await expect(cell).toHaveValue("editor"); // the list has caught up, so the next change starts from editor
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

test("controls that would leave no admin ask first and warn; your own account stays locked", async ({ page }) => {
  // TEST-TT-012-14 verifies REQ-TT-012-14 (application rules) and TEST-TT-026-07 verifies REQ-TT-026-07.
  const me = runAccount();
  await page.goto("/admin/users");
  await page.getByLabel("Search users").fill(me.username);
  await page.getByRole("button", { name: `Open ${me.username}`, exact: true }).click();
  const panel = page.getByRole("dialog", { name: me.username });
  await expect(panel.getByRole("button", { name: "Disable" })).toBeDisabled();
  await expect(panel.getByText("You cannot disable your own account")).toBeVisible();
  await expect(panel.getByText("Only admin of this project")).toHaveCount(0);
  // The run account is the only admin of the seeded projects: demoting asks first and warns.
  const role = panel.getByLabel(`Role of ${me.username} in ${alpha.project.name}`);
  await expect(role).toBeEnabled();
  await role.selectOption("editor");
  const ask = page.getByRole("dialog", { name: `Make ${me.username} Editor in ${alpha.project.name}?` });
  await expect(ask).toContainText(`${alpha.project.name} will have no project admin`);
  await evidence(page, "last-admin-warning");
  await ask.getByRole("button", { name: "Cancel" }).click();
  expect(await roleIn(alpha, { id: me.id } as Person)).toBe("admin");
  await panel.getByRole("button", { name: `Remove ${me.username} from ${alpha.project.name}` }).click();
  const leave = page.getByRole("dialog", { name: `Remove ${me.username} from ${alpha.project.name}?` });
  await expect(leave).toContainText("will have no project admin");
  await leave.getByRole("button", { name: "Cancel" }).click();
  await page.keyboard.press("Escape");

  await page.goto(`/p/${alpha.project.slug}/settings#members`);
  await expect(page.getByLabel(`Project role of ${me.username}`)).toBeEnabled();
  await page.getByRole("button", { name: `Remove ${me.username}` }).click();
  const fromSettings = page.getByRole("dialog", { name: `Remove ${me.username} from ${alpha.project.name}?` });
  await expect(fromSettings).toContainText("will have no project admin");
  await fromSettings.getByRole("button", { name: "Cancel" }).click();
  expect(await roleIn(alpha, { id: me.id } as Person)).toBe("admin");
});

/** A project with no members at all, made through the API (TT-026); removed by adding yourself first. */
async function orphan(label: string) {
  const name = `E2E ${label} ${Date.now().toString(36)}`;
  const made = await alpha.api.post("/api/projects", { data: { name, first_admin_username: null } });
  expect(made.ok()).toBeTruthy();
  const project = (await made.json()) as { id: number; name: string };
  return {
    project,
    async cleanup() {
      await alpha.api.post(`/api/projects/${project.id}/members`, { data: { username: runAccount().username, role: "admin" } });
      await alpha.api.delete(`/api/projects/${project.id}`);
    },
  };
}

test("an application admin manages access to a project they are not in, and sees which have no admin", async ({ page }) => {
  // TEST-TT-026-06 verifies REQ-TT-026-06 (and REQ-TT-026-01 through the UI).
  const lone = await orphan("access-lone");
  try {
    const p = await person();
    await page.goto("/admin/users");
    await page.getByRole("button", { name: "Access", exact: true }).click();
    await page.getByLabel("Search users").fill(p.username);
    const header = page.getByRole("columnheader", { name: new RegExp(lone.project.name) });
    await expect(header).toContainText("No admin");
    await evidence(page, "access-every-project");
    const cell = page.getByLabel(`Role of ${p.username} in ${lone.project.name}`);
    await cell.selectOption("admin");
    await expect
      .poll(async () => {
        const rows = (await (await alpha.api.get(`/api/projects/${lone.project.id}/members`)).json()) as { user_id: number; role: string }[];
        return rows.find((m) => m.user_id === p.id)?.role ?? null;
      })
      .toBe("admin");
    await expect(header).not.toContainText("No admin");

    const panel = await openPanel(page, p);
    await expect(panel.getByLabel(`Role of ${p.username} in ${lone.project.name}`)).toHaveValue("admin");
  } finally {
    await lone.cleanup();
  }
});

test("a new project can be created without a first admin", async ({ page }) => {
  // TEST-TT-026-05 verifies REQ-TT-026-05 in the browser.
  const name = `E2E no-admin ${Date.now().toString(36)}`;
  await page.goto("/");
  await page.getByRole("button", { name: /new project|create a project/i }).first().click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByPlaceholder(/Portfolio site/).fill(name);
  const first = dialog.getByLabel(/First project admin/);
  await expect(first).toHaveValue(runAccount().username); // you, unless cleared
  await first.fill("");
  await evidence(page, "new-project-no-admin");
  await dialog.getByRole("button", { name: /create/i }).click();
  await expect(page).toHaveURL(/\/admin\/users/); // not a member of it: managed from the Administration page
  let id: number | undefined;
  await expect
    .poll(async () => {
      const all = (await (await alpha.api.get("/api/projects/access")).json()) as { id: number; name: string; admins: number }[];
      const made = all.find((x) => x.name === name);
      id = made?.id;
      return made?.admins ?? null;
    })
    .toBe(0);
  await alpha.api.post(`/api/projects/${id}/members`, { data: { username: runAccount().username, role: "admin" } });
  await alpha.api.delete(`/api/projects/${id}`);
});
