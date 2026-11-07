import { type APIRequestContext, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../../helpers";

// TT-059 on a phone: the bell sits in the top bar (TT-054) and opens the task full screen.

let seed: Seed;
let admin: APIRequestContext;
let editor: Person;
let task: number;

test.beforeAll(async () => {
  admin = await sessionApi();
  seed = await seedProject("phone mentions");
  editor = await createPerson(admin);
  await seed.api.post(`/api/projects/${seed.project.id}/members`, { data: { username: editor.username, role: "editor" } });
  task = await seed.task("Check the venue", "Todo");
  await admin.post("/api/me/notifications/read", { data: { all: true } });
});

test.afterAll(async () => {
  await seed.cleanup();
  await retire(admin, editor);
});

test("the top bar's bell shows the count and opens the task", async ({ page }) => {
  // TEST-TT-059-11 verifies REQ-TT-059-11 (phone).
  await editor.api.post(`/api/tasks/${task}/comments`, { data: { body: `@${runAccount().username} can you call them?` } });
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const bell = page.getByRole("banner", { name: "Top bar" }).getByRole("button", { name: "Notifications, 1 unread" });
  await expect(bell).toBeVisible();
  const box = await bell.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await bell.click();
  await expect(page.getByRole("menuitem", { name: /Check the venue/ })).toBeVisible();
  await evidence(page, "phone-notification-bell");
  await page.getByRole("menuitem", { name: /Check the venue/ }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Check the venue" })).toBeVisible();
  await expect.poll(async () => (await (await admin.get("/api/me/notifications")).json()).unread).toBe(0);
});
