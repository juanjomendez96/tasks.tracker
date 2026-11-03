import { type APIRequestContext, type Browser, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-024: per-person numbers on the Analytics People tab, with its privacy rules.

let seed: Seed;
let admin: APIRequestContext;
let editor: Person;

test.beforeAll(async () => {
  seed = await seedProject("people");
  admin = await sessionApi();
  editor = await createPerson(admin);
  const added = await seed.api.post(`/api/projects/${seed.project.id}/members`, {
    data: { username: editor.username, role: "editor" },
  });
  expect(added.ok()).toBeTruthy();
  // The editor creates and finishes a task through the API, as themselves.
  const made = await editor.api.post("/api/tasks", { data: { project_id: seed.project.id, title: "Editor's work" } });
  expect(made.ok(), await made.text()).toBeTruthy();
  const id = (await made.json()).id;
  const moved = await editor.api.post(`/api/tasks/${id}/move`, { data: { column_id: seed.columns["Done"] } });
  expect(moved.ok(), await moved.text()).toBeTruthy();
});

test.afterAll(async () => {
  await retire(admin, editor);
  await admin.dispose();
  await seed.cleanup();
});

const setPeople = (on: boolean) =>
  seed.api.patch(`/api/projects/${seed.project.id}`, { data: { settings: { people_metrics: on } } });

async function asEditor(browser: Browser) {
  const context = await browser.newContext({ storageState: editor.storageState, viewport: { width: 1440, height: 900 } });
  return { context, page: await context.newPage() };
}

test("project admins see everyone on the People tab, with no ranking", async ({ page }) => {
  // TEST-TT-024-09 verifies REQ-TT-024-09 (admin view); TEST-TT-024-08 verifies REQ-TT-024-08.
  await page.goto(`/p/${seed.project.slug}/analytics?tab=people`);
  await expect(page.getByRole("tab", { name: "People" })).toHaveAttribute("aria-selected", "true");
  const table = page.getByRole("table", { name: "People" });
  const row = table.getByRole("row", { name: new RegExp(editor.username) });
  await expect(row.getByRole("button", { name: `Done by ${editor.username}: 1` })).toBeVisible();
  await expect(row.getByRole("button", { name: `Created by ${editor.username}: 1` })).toBeVisible();
  const names = await table.locator("tbody tr th").allTextContents();
  expect(names.at(-1)).toContain("Claude");
  expect(names).toContain(runAccount().username);
  await expect(page.getByText("Only project admins and each person can see these numbers")).toBeVisible();
  // No ranking: headers are plain text, nothing sorts or colours by a number.
  await expect(table.locator("thead button")).toHaveCount(0);
  await expect(table.locator("thead [aria-sort]")).toHaveCount(0);
  await evidence(page, "analytics-people");

  await row.getByRole("button", { name: `Done by ${editor.username}: 1` }).click();
  await expect(page.getByRole("region", { name: "Tasks behind this number" }).getByText("Editor's work")).toBeVisible();
});

test("a member who is not an admin sees only the People tab and their own row", async ({ browser }) => {
  // TEST-TT-024-09 verifies REQ-TT-024-09 (member view).
  const { context, page } = await asEditor(browser);
  await page.goto(`/p/${seed.project.slug}`);
  await page.getByRole("link", { name: "Analytics", exact: true }).click();
  await expect(page.getByRole("tab")).toHaveCount(1);
  await expect(page.getByRole("tab", { name: "People" })).toHaveAttribute("aria-selected", "true");
  const rows = page.getByRole("table", { name: "People" }).locator("tbody tr");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(editor.username);
  await expect(page.getByText("Only project admins and each person can see these numbers")).toBeVisible();
  await evidence(page, "analytics-people-member");
  // The other tabs stay admin-only on the server too.
  expect((await editor.api.get(`/api/projects/${seed.project.id}/analytics`)).status()).toBe(403);
  await context.close();
});

test("turning the People tab off hides it for everyone", async ({ page, browser }) => {
  // TEST-TT-024-07 verifies REQ-TT-024-07 in the browser.
  await page.goto(`/p/${seed.project.slug}/settings`);
  const toggle = page.getByLabel("Show per-person numbers (Analytics → People)");
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect.poll(async () => (await (await seed.api.get(`/api/projects/${seed.project.id}`)).json()).settings.people_metrics).toBe(false);
  await evidence(page, "settings-people-switch");
  try {
    await page.goto(`/p/${seed.project.slug}/analytics`);
    await expect(page.getByRole("tab", { name: "Overview" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "People" })).toHaveCount(0);

    const { context, page: them } = await asEditor(browser);
    await them.goto(`/p/${seed.project.slug}`);
    await expect(them.getByRole("navigation", { name: "Boards" }).getByRole("link", { name: "Board" })).toBeVisible();
    await expect(them.getByRole("link", { name: "Analytics", exact: true })).toHaveCount(0);
    await them.goto(`/p/${seed.project.slug}/analytics`);
    await expect(them.getByText("Analytics is for project admins.")).toBeVisible();
    await context.close();
  } finally {
    expect((await setPeople(true)).ok()).toBeTruthy();
  }
});
