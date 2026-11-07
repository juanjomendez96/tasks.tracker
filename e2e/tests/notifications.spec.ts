import { type APIRequestContext, type Page, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-059: @mentions in task comments, and the bell that tells the person mentioned.

let seed: Seed;
let admin: APIRequestContext;
let editor: Person;
let task: number;
let other: number;

test.beforeAll(async () => {
  admin = await sessionApi();
  seed = await seedProject("mentions");
  editor = await createPerson(admin);
  const added = await seed.api.post(`/api/projects/${seed.project.id}/members`, {
    data: { username: editor.username, role: "editor" },
  });
  expect(added.ok(), await added.text()).toBeTruthy();
  task = await seed.task("Plan the launch", "Todo");
  other = await seed.task("Write the press note", "Todo");
  await admin.post("/api/me/notifications/read", { data: { all: true } }); // a clean bell
});

test.afterAll(async () => {
  await seed.cleanup();
  await retire(admin, editor);
});

const bell = (page: Page) => page.getByRole("button", { name: /^Notifications/ });
const mention = (id: number, body: string) =>
  editor.api.post(`/api/tasks/${id}/comments`, { data: { body } }).then((r) => expect(r.ok()).toBeTruthy());

test("typing @ offers the people of the project, and a mention shows as a chip", async ({ page }) => {
  // TEST-TT-059-12 verifies REQ-TT-059-12.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${task}`);
  const thread = page.getByRole("dialog").getByRole("region", { name: "Comments" });
  const box = thread.getByLabel("Write a comment");
  const people = page.getByRole("listbox", { name: "Mention someone" });

  await box.fill("Can you check this @");
  await expect(people).toBeVisible();
  await expect(people.getByRole("option", { name: new RegExp(editor.username) })).toBeVisible();
  await expect(people.getByRole("option", { name: new RegExp(runAccount().username) })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(people).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeVisible(); // Escape closed only the picker

  await box.fill("Can you check this @");
  await box.pressSequentially(editor.username.slice(0, 12));
  await expect(people.getByRole("option")).toHaveCount(1);
  await expect(people.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  await expect(people).toHaveCSS("opacity", "1"); // faded in
  await evidence(page, "mention-picker");
  await page.keyboard.press("Enter");
  await expect(people).toHaveCount(0);
  await expect(box).toHaveValue(`Can you check this @${editor.username} `);
  await box.pressSequentially("and @nobody.here please");
  await thread.getByRole("button", { name: "Comment", exact: true }).click();

  await expect(thread.locator(`[data-mention="${editor.username}"]`)).toHaveText(`@${editor.username}`);
  await expect(thread.locator("[data-mention]")).toHaveCount(1); // @nobody.here stays text
  await expect(thread.getByText("@nobody.here", { exact: false })).toBeVisible();
  await evidence(page, "mention-chip");
  // the server decided who was told
  await expect
    .poll(async () => (await (await editor.api.get("/api/me/notifications")).json()).unread)
    .toBe(1);
});

test("the bell counts new mentions live, opens the task and marks it read", async ({ page }) => {
  // TEST-TT-059-11 verifies REQ-TT-059-11.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await expect(bell(page)).toHaveAccessibleName("Notifications");

  await mention(task, `@${runAccount().username} what do you think?`);
  await expect(bell(page)).toHaveAccessibleName("Notifications, 1 unread"); // no reload
  await bell(page).click();
  const menu = page.getByRole("menu", { name: "Notifications" });
  const item = menu.getByRole("menuitem", { name: /Plan the launch/ });
  await expect(item).toContainText(`${editor.username} mentioned you`);
  await evidence(page, "notification-bell");
  await item.click();

  await expect(page).toHaveURL(new RegExp(`[?&]task=${task}`));
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Plan the launch" })).toBeVisible();
  await page.keyboard.press("Escape"); // the dialog hides the rest of the page from the accessibility tree
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(`/p/${seed.project.slug}/b/${seed.boardSlug}`); // Close went back
  await expect(bell(page)).toHaveAccessibleName("Notifications");

  await mention(other, `@${runAccount().username} one`);
  await mention(other, `@${runAccount().username} two`);
  await expect(bell(page)).toHaveAccessibleName("Notifications, 2 unread");
  await bell(page).click();
  await page.getByRole("menuitem", { name: "Mark all as read" }).click();
  await expect(bell(page)).toHaveAccessibleName("Notifications");
});

test("a task you can no longer see is not named", async ({ page }) => {
  // TEST-TT-059-11 verifies REQ-TT-059-11 (lost access).
  const secret = await seedProject("mentions secret");
  const me = runAccount();
  await secret.api.post(`/api/projects/${secret.project.id}/members`, {
    data: { username: editor.username, role: "editor" },
  });
  const hidden = await secret.task("Hidden roadmap", "Todo");
  await mention(hidden, `@${me.username} look`);
  // I leave the project (an application admin may still manage its members)
  await secret.api.delete(`/api/projects/${secret.project.id}/members/${me.id}`);

  await page.goto("/me");
  await expect(bell(page)).toHaveAccessibleName("Notifications, 1 unread");
  await bell(page).click();
  const menu = page.getByRole("menu", { name: "Notifications" });
  await expect(menu.getByRole("menuitem", { name: /a task you can no longer see/ })).toBeVisible();
  await expect(menu.getByText("Hidden roadmap")).toHaveCount(0);
  await menu.getByRole("menuitem", { name: /a task you can no longer see/ }).click();
  await expect(bell(page)).toHaveAccessibleName("Notifications");

  await secret.api.post(`/api/projects/${secret.project.id}/members`, { data: { username: me.username, role: "admin" } });
  await secret.cleanup();
});
