import { expect, test } from "@playwright/test";
import { createPerson, retire } from "../auth";
import { evidence, seedProject, sessionApi } from "../helpers";

test("a project admin adds members and each role sees the project differently", async ({ page, browser }) => {
  // TEST-TT-007-31 verifies REQ-TT-007-31 and TEST-TT-007-37 verifies REQ-TT-007-37 in the browser.
  const admin = await sessionApi();
  const seed = await seedProject("members");
  const reviewer = await createPerson(admin);
  const editor = await createPerson(admin);
  try {
    await seed.api.post(`/api/projects/${seed.project.id}/boards`, { data: { name: "Second" } });

    await page.goto(`/p/${seed.project.slug}/settings#members`);
    await expect(page.getByRole("heading", { name: "Members", exact: true })).toBeVisible();
    const add = page.locator("form").filter({ hasText: "Add member" });
    await add.getByLabel("Person").fill(reviewer.username);
    await add.getByLabel("Role").selectOption("reviewer");
    await add.getByRole("button", { name: "Add member" }).click();
    await expect(page.getByLabel(`Project role of ${reviewer.username}`)).toHaveValue("reviewer"); // not getByText: the picker lists the name too
    await add.getByLabel("Person").fill(editor.username);
    await add.getByLabel("Role").selectOption("editor");
    await add.getByRole("button", { name: "Add member" }).click();
    await expect(page.getByLabel(`Project role of ${editor.username}`)).toHaveValue("editor");

    // The reviewer may take part on the second board as an editor, and nowhere else.
    await page
      .locator("details")
      .filter({ has: page.getByLabel(`Role of ${reviewer.username} on Second`) })
      .getByText("Different role on a board")
      .click();
    await page.getByLabel(`Role of ${reviewer.username} on Second`).selectOption("editor");
    await expect(page.getByLabel(`Role of ${reviewer.username} on Second`)).toHaveValue("editor");
    await evidence(page, "members-settings");

    const boards = (await (await seed.api.get(`/api/projects/${seed.project.id}/boards`)).json()) as { id: number; slug: string }[];
    const second = boards.find((b) => b.slug === "second")!;
    const secondColumn = ((await (await seed.api.get(`/api/projects/${seed.project.id}/boards/second`)).json()) as { columns: { id: number }[] }).columns[0].id;
    const onFirst = await reviewer.api.post("/api/tasks", { data: { project_id: seed.project.id, title: "no" } });
    expect(onFirst.status()).toBe(403);
    const onSecond = await reviewer.api.post("/api/tasks", { data: { project_id: seed.project.id, board_id: second.id, column_id: secondColumn, title: "yes" } });
    expect(onSecond.status()).toBe(201);

    // The reviewer's own view: a role note, and settings limited to the member list and the activity.
    const them = await browser.newContext({ storageState: reviewer.storageState, viewport: { width: 1440, height: 900 } });
    const view = await them.newPage();
    await view.goto(`/p/${seed.project.slug}`);
    await expect(view.getByText("Reviewer: read and comment")).toBeVisible();
    await evidence(view, "board-as-reviewer");
    await view.goto(`/p/${seed.project.slug}/settings`);
    await expect(view.getByRole("tab")).toHaveText(["Members", "Activity"]);
    await expect(view.getByRole("heading", { name: "Members", exact: true })).toBeVisible();
    await expect(view.getByRole("button", { name: /Add member/ })).toHaveCount(0);
    await evidence(view, "settings-as-reviewer");
    await them.close();

    // Someone who is not a member does not even get a 403: the project is not there.
    const stranger = await createPerson(admin);
    const gone = await stranger.api.get(`/api/projects/${seed.project.id}`);
    expect(gone.status()).toBe(404);
    await retire(admin, stranger);
  } finally {
    await seed.cleanup();
    await retire(admin, reviewer, editor);
    await admin.dispose();
  }
});
