import { type APIRequestContext, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-041: one assignee per task, picked in the dialog, shown on the card, filtered on the board.

let seed: Seed;
let admin: APIRequestContext;
let editor: Person;
let notes: number;
let login: number;

test.beforeAll(async () => {
  admin = await sessionApi();
  seed = await seedProject("assignee");
  editor = await createPerson(admin);
  const added = await seed.api.post(`/api/projects/${seed.project.id}/members`, {
    data: { username: editor.username, role: "editor" },
  });
  expect(added.ok(), await added.text()).toBeTruthy();
  notes = await seed.task("Write the release notes", "Todo");
  login = await seed.task("Fix the login page", "Todo");
});

test.afterAll(async () => {
  await seed.cleanup();
  await retire(admin, editor);
});

const board = (page: import("@playwright/test").Page, query = "") =>
  page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}${query}`);

test("the dialog assigns a task to a board member, and the card and history show it", async ({ page }) => {
  // TEST-TT-041-07 verifies REQ-TT-041-07.
  await board(page, `?task=${notes}`);
  const dialog = page.getByRole("dialog");
  const picker = dialog.getByLabel("Assignee");
  await expect(picker.locator(`option[value="${editor.id}"]`)).toHaveText(editor.username);
  await expect(picker.locator(`option[value="${runAccount().id}"]`)).toHaveCount(1);
  await picker.selectOption(String(editor.id));
  await expect(picker).toHaveValue(String(editor.id));
  await expect(dialog.getByText(`Assigned to ${editor.username}`)).toBeVisible(); // the history
  await evidence(page, "assignee-picker");
  await page.keyboard.press("Escape");

  // TEST-TT-041-06 verifies REQ-TT-041-06 (the card's badge).
  await expect(page.getByLabel(`Assigned to ${editor.username}`)).toBeVisible();

  // Losing access keeps the assignee, marked "no access".
  await seed.api.delete(`/api/projects/${seed.project.id}/members/${editor.id}`);
  await board(page, `?task=${notes}`);
  await expect(page.getByRole("dialog").getByText("no access", { exact: true })).toBeVisible();
  await page.getByRole("dialog").getByLabel("Assignee").selectOption("");
  await expect.poll(async () => (await (await seed.api.get(`/api/tasks/${notes}`)).json()).assignee).toBeNull();
  await seed.api.post(`/api/projects/${seed.project.id}/members`, { data: { username: editor.username, role: "editor" } });
});

test("assignee=me shows only my tasks, survives a reload and a saved view", async ({ page }) => {
  // TEST-TT-041-06 verifies REQ-TT-041-06.
  const me = runAccount();
  await seed.api.patch(`/api/tasks/${login}`, { data: { assignee_id: me.id } });
  await seed.api.patch(`/api/tasks/${notes}`, { data: { assignee_id: editor.id } });

  await board(page, "?assignee=me");
  await expect(page.getByText("Fix the login page")).toBeVisible();
  await expect(page.getByText("Write the release notes")).toHaveCount(0);
  await expect(page.getByLabel(`Assigned to ${me.username}`)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Fix the login page")).toBeVisible();
  await expect(page.getByText("Write the release notes")).toHaveCount(0);
  await expect(page.getByLabel("Assignee", { exact: true })).toHaveValue("me");

  page.once("dialog", (d) => d.accept("Mine"));
  await page.getByRole("button", { name: "Save as view" }).click();
  await expect(page.getByRole("button", { name: "Mine", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "All tasks" }).click();
  await expect(page.getByText("Write the release notes")).toBeVisible();
  await page.getByRole("button", { name: "Mine", exact: true }).click();
  await expect(page.getByText("Write the release notes")).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get("assignee")).toBe("me");

  await page.getByLabel("Assignee", { exact: true }).selectOption("none");
  await expect(page.getByText("Fix the login page")).toHaveCount(0);
  await expect(page.getByText("Write the release notes")).toHaveCount(0);
  await board(page, `?assignee=${editor.username}`);
  await expect(page.getByText("Write the release notes")).toBeVisible();
  await expect(page.getByText("Fix the login page")).toHaveCount(0);
});
