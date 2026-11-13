import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../helpers";
import { stripes } from "../png";

// TT-072: text typed into a task's or idea's fields is kept as a draft (this browser, this person) until it
// is saved or discarded, looks different from saved text, and is never overwritten by a change from elsewhere.

let seed: Seed;
let taskId: number;
let ideaId: number;
const col = () => Object.keys(seed.columns)[1];

test.beforeAll(async () => {
  seed = await seedProject("drafts");
  taskId = await seed.task("Draft target", col(), { description: "Saved description" });
  const idea = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "Draft idea" } });
  ideaId = (await idea.json()).id;
});
test.afterAll(async () => {
  await seed.cleanup();
});

const taskUrl = () => `/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`;
const boardUrl = () => `/p/${seed.project.slug}/b/${seed.boardSlug}`;
const savedDescription = async () => (await (await seed.api.get(`/api/tasks/${taskId}`)).json()).description as string;
const closeDialog = (page: Page) => page.getByRole("dialog").getByRole("button", { name: "Close" }).first().click();
const storedDrafts = (page: Page) =>
  page.evaluate((user) => JSON.parse(localStorage.getItem(`tt.drafts.${user}`) ?? "{}"), runAccount().username);

async function typeDescription(page: Page, text: string) {
  await page.getByRole("button", { name: "Description. Click to edit" }).click();
  await page.getByRole("textbox", { name: "Description" }).fill(text);
}

test.beforeEach(async () => {
  await seed.api.patch(`/api/tasks/${taskId}`, { data: { description: "Saved description", output: "", title: "Draft target" } });
});

test("TEST-TT-072-03 TEST-TT-072-04 TEST-TT-072-05 a typed description is a draft: kept on close and reload, and marked", async ({ page }) => {
  // TEST-TT-072-03 verifies REQ-TT-072-03. TEST-TT-072-04 verifies REQ-TT-072-04. TEST-TT-072-05 verifies REQ-TT-072-05.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await typeDescription(page, "Half written thought");
  await expect(dialog.getByRole("status").filter({ hasText: "Draft — not saved" })).toBeVisible();
  expect((await storedDrafts(page))[`task:${taskId}:description`]).toMatchObject({
    text: "Half written thought",
    base: "Saved description",
  });
  expect(await savedDescription()).toBe("Saved description"); // nothing was sent

  // TEST-TT-072-09 verifies REQ-TT-072-09: closing keeps the draft with no prompt, and the dialog counts it.
  await expect(dialog.getByText("1 draft", { exact: true })).toBeVisible();
  await closeDialog(page);
  await expect(dialog).toHaveCount(0);
  // TEST-TT-072-10 verifies REQ-TT-072-10: the card carries a marker.
  await expect(page.getByLabel("You have an unsaved draft")).toHaveCount(1);

  await page.getByText("Draft target").click();
  const draft = dialog.getByRole("group", { name: "Description draft" });
  await expect(draft).toContainText("Half written thought");
  await expect(draft.getByText("Draft", { exact: true })).toBeVisible();
  await expect(draft).toHaveClass(/draft-field/);
  await expect(draft.getByRole("status")).toHaveText("Draft — not saved");
  for (const name of ["Continue editing description", "Save description", "Discard description draft"])
    await expect(draft.getByRole("button", { name })).toBeVisible();

  await page.reload();
  await expect(dialog.getByRole("group", { name: "Description draft" })).toContainText("Half written thought");
  await expect(dialog.getByText("1 draft", { exact: true })).toBeVisible();
});

test("TEST-TT-072-05 TEST-TT-072-17 a saved field is plain, a draft is dashed and tinted, with no animation under reduced motion", async ({ page }) => {
  // TEST-TT-072-05 verifies REQ-TT-072-05. TEST-TT-072-17 verifies REQ-TT-072-17.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  const saved = dialog.getByRole("button", { name: "Description. Click to edit" });
  await expect(saved).not.toHaveClass(/draft-field/);
  await typeDescription(page, "A draft beside a saved output");
  await page.keyboard.press("Tab"); // out of the textarea, still editing
  await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveClass(/draft-field/);
  const motion = await dialog
    .locator(".draft-field, .draft-badge")
    .evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
  expect(motion.every((n) => n === "none")).toBeTruthy();
  const border = await dialog.getByRole("textbox", { name: "Description" }).evaluate((e) => getComputedStyle(e).borderStyle);
  expect(border).toBe("dashed");
});

test("TEST-TT-072-06 saving a draft sends it, clears the draft and the marker", async ({ page }) => {
  // TEST-TT-072-06 verifies REQ-TT-072-06.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await typeDescription(page, "Now the final text");
  await dialog.getByRole("button", { name: "Save description" }).click();
  await expect(dialog.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await expect.poll(savedDescription).toBe("Now the final text");
  expect(await storedDrafts(page)).toEqual({});
  await expect(dialog.getByRole("group", { name: "Description draft" })).toHaveCount(0);
  await expect(dialog.getByText("draft", { exact: false }).filter({ hasText: /^\d+ drafts?$/ })).toHaveCount(0);
  await closeDialog(page);
  await expect(page.getByLabel("You have an unsaved draft")).toHaveCount(0);
});

test("TEST-TT-072-06 a save the server refuses keeps the draft", async ({ page }) => {
  // TEST-TT-072-06 verifies REQ-TT-072-06.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await page.route(`**/api/tasks/${taskId}`, (route) =>
    route.request().method() === "PATCH" ? route.fulfill({ status: 422, json: { detail: "Nope, refused" } }) : route.continue(),
  );
  await typeDescription(page, "Will not be accepted");
  await dialog.getByRole("button", { name: "Save description" }).click();
  await expect(dialog.getByText("Nope, refused")).toBeVisible();
  await expect(dialog.getByRole("group", { name: "Description draft" })).toContainText("Will not be accepted");
  expect(Object.keys(await storedDrafts(page))).toEqual([`task:${taskId}:description`]);
});

test("TEST-TT-072-07 discarding a draft brings the saved text back", async ({ page }) => {
  // TEST-TT-072-07 verifies REQ-TT-072-07.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await typeDescription(page, "Throw this away");
  await dialog.getByRole("button", { name: "Discard description draft" }).click();
  await expect(dialog.getByText("Saved description")).toBeVisible();
  await expect(dialog.getByRole("group", { name: "Description draft" })).toHaveCount(0);
  expect(await storedDrafts(page)).toEqual({});
});

test("TEST-TT-072-08 a change from elsewhere never overwrites the draft", async ({ page }) => {
  // TEST-TT-072-08 verifies REQ-TT-072-08.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await typeDescription(page, "My unfinished version");
  await page.reload(); // the editor closes, the draft stays
  await seed.api.patch(`/api/tasks/${taskId}`, { data: { description: "Someone else's version" } });

  const draft = dialog.getByRole("group", { name: "Description draft" });
  await expect(draft.getByText("The saved version changed while you had a draft.")).toBeVisible();
  await expect(draft).toContainText("My unfinished version");
  await expect(dialog.getByText("Someone else's version")).toHaveCount(0);
  await evidence(page, "draft-changed-elsewhere");

  await draft.getByRole("button", { name: "Show saved version" }).click();
  await expect(draft.getByText("Someone else's version")).toBeVisible();
  await expect(draft).toContainText("My unfinished version");
  expect(await storedDrafts(page)).toMatchObject({ [`task:${taskId}:description`]: { text: "My unfinished version" } });

  await draft.getByRole("button", { name: "Save description anyway" }).click();
  await expect.poll(savedDescription).toBe("My unfinished version");
  await expect(dialog.getByRole("group", { name: "Description draft" })).toHaveCount(0);
});

test("TEST-TT-072-08 Keep my draft accepts the new saved version as the base", async ({ page }) => {
  // TEST-TT-072-08 verifies REQ-TT-072-08.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await typeDescription(page, "Mine");
  await page.reload();
  await seed.api.patch(`/api/tasks/${taskId}`, { data: { description: "Theirs" } });
  const draft = dialog.getByRole("group", { name: "Description draft" });
  await draft.getByRole("button", { name: "Keep my draft" }).click();
  await expect(draft.getByText("The saved version changed while you had a draft.")).toHaveCount(0);
  await expect(draft.getByRole("button", { name: "Save description", exact: true })).toBeVisible();
  expect((await storedDrafts(page))[`task:${taskId}:description`].base).toBe("Theirs");
});

test("TEST-TT-072-03 a comment draft, a title draft and an output draft are kept too", async ({ page }) => {
  // TEST-TT-072-03 verifies REQ-TT-072-03.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  const thread = dialog.getByRole("region", { name: "Comments" });
  await thread.getByLabel("Write a comment").fill("A thought for the thread");
  await expect(thread.getByRole("status")).toHaveText("Draft — not saved");
  await dialog.getByRole("button", { name: "Output. Click to edit" }).click();
  await dialog.getByRole("textbox", { name: "Output" }).fill("Half an output");
  await dialog.getByRole("button", { name: /^Title: / }).click();
  await dialog.getByRole("textbox", { name: "Title" }).fill("Draft target, renamed");
  await expect(dialog.getByText("3 drafts", { exact: true })).toBeVisible();
  // Escape leaves the editor (and this dialog) but keeps what was typed.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.goto(taskUrl());
  await expect(thread.getByLabel("Write a comment")).toHaveValue("A thought for the thread");
  await expect(dialog.getByRole("group", { name: "Output draft" })).toContainText("Half an output");
  await expect(dialog.getByRole("group", { name: "Title draft" })).toContainText("Draft target, renamed");
  expect(await (await seed.api.get(`/api/tasks/${taskId}`)).json()).toMatchObject({ title: "Draft target" });

  await thread.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(thread.getByRole("listitem")).toHaveCount(1);
  await expect(thread.getByLabel("Write a comment")).toHaveValue("");
  await expect(dialog.getByText("2 drafts", { exact: true })).toBeVisible();
  await dialog.getByRole("group", { name: "Title draft" }).getByRole("button", { name: "Save title" }).click();
  await expect(dialog.getByRole("heading", { name: "Draft target, renamed" })).toBeVisible();
  await dialog.getByRole("button", { name: "Discard output draft" }).click();
  await expect(dialog.getByText(/^\d+ drafts?$/)).toHaveCount(0);
});

test("TEST-TT-072-03 an idea's title and fields keep drafts, and the list row and card show a marker", async ({ page }) => {
  // TEST-TT-072-03 verifies REQ-TT-072-03.
  await page.goto(`/p/${seed.project.slug}/ideas?idea=${ideaId}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Problem. Click to edit" }).click();
  await dialog.getByRole("textbox", { name: "Problem" }).fill("Why this matters, unfinished");
  await expect(dialog.getByText("1 draft", { exact: true })).toBeVisible();
  await closeDialog(page);
  await expect(page.getByLabel("You have an unsaved draft")).toHaveCount(1); // TEST-TT-072-10 verifies REQ-TT-072-10, the list row
  await page.goto(`/p/${seed.project.slug}/ideas?idea=${ideaId}&view=board`);
  await closeDialog(page);
  await expect(page.getByLabel("You have an unsaved draft")).toHaveCount(1); // the board card
  await page.goto(`/p/${seed.project.slug}/ideas?idea=${ideaId}`);
  await expect(dialog.getByRole("group", { name: "Problem draft" })).toContainText("Why this matters, unfinished");
  await dialog.getByRole("button", { name: "Discard problem draft" }).click();
});

test("TEST-TT-072-12 a draft the browser cannot keep says so and stays on screen", async ({ page }) => {
  // TEST-TT-072-12 verifies REQ-TT-072-12.
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k.startsWith("tt.drafts.")) throw new DOMException("full", "QuotaExceededError");
      return set.call(this, k, v);
    };
  });
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await typeDescription(page, "Cannot be stored");
  await expect(dialog.getByText("This draft is not kept in this browser")).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue("Cannot be stored");
});

test("TEST-TT-072-13 another tab's draft shows up, but never replaces text being typed", async ({ page, context }) => {
  // TEST-TT-072-13 verifies REQ-TT-072-13.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Output. Click to edit" })).toBeVisible();
  const other = await context.newPage();
  await other.goto(taskUrl());
  await other.getByRole("button", { name: "Output. Click to edit" }).click();
  await other.getByRole("textbox", { name: "Output" }).fill("From the other tab");
  await expect(dialog.getByRole("group", { name: "Output draft" })).toContainText("From the other tab");

  // Now this tab is typing in the description; the other tab writes the same field.
  await typeDescription(page, "Typing here");
  // The draft arrives there as a draft panel; continue editing it and type over it.
  await other.getByRole("button", { name: "Continue editing description" }).click();
  await other.getByRole("textbox", { name: "Description" }).fill("Typed over there");
  await expect(other.getByRole("textbox", { name: "Description" })).toHaveValue("Typed over there");
  await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue("Typing here");
  await other.close();
});

test("TEST-TT-072-18 editors without a draft key keep working as before and store nothing", async ({ page }) => {
  // TEST-TT-072-18 verifies REQ-TT-072-18.
  await page.goto(boardUrl());
  const name = await page.getByRole("button", { name: /^Name of .*Click to edit/ }).first();
  await name.click();
  await page.getByRole("textbox", { name: /^Name of / }).fill("Abandoned rename");
  await page.keyboard.press("Escape");
  expect(await storedDrafts(page)).toEqual({});
});

test("TEST-TT-072-05 evidence: a draft beside saved fields, light and dark", async ({ page }) => {
  // TEST-TT-072-05 verifies REQ-TT-072-05.
  await seed.api.patch(`/api/tasks/${taskId}`, { data: { output: "A saved output, in its own panel." } });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await typeDescription(page, "## Plan\n\nA draft, typed but not saved.");
  await page.reload();
  await expect(dialog.getByRole("group", { name: "Description draft" })).toBeVisible();
  await dialog.getByRole("region", { name: "Comments" }).getByLabel("Write a comment").fill("A comment draft");
  await evidence(page, "draft-vs-saved-light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(dialog.getByRole("group", { name: "Description draft" })).toBeVisible();
  await page.waitForTimeout(400); // the buttons' colour transition (150 ms) must have settled
  await evidence(page, "draft-vs-saved-dark");
});

test("TEST-TT-072-20 text typed while a comment is being posted stays as the draft", async ({ page }) => {
  // TEST-TT-072-20 verifies REQ-TT-072-20.
  const own = await seed.task("Comment race", col()); // its own thread, so the counts below are exact
  await page.route(`**/api/tasks/${own}/comments`, async (route) => {
    if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 1500)); // a slow answer
    await route.continue();
  });
  await page.goto(`${boardUrl()}?task=${own}`);
  const dialog = page.getByRole("dialog");
  const thread = dialog.getByRole("region", { name: "Comments" });
  const box = thread.getByLabel("Write a comment");
  await box.fill("First thought");
  await thread.getByRole("button", { name: "Comment", exact: true }).click();
  await box.press("End");
  await box.pressSequentially(" and a second one"); // typed while the request is in flight
  await expect(thread.getByRole("listitem")).toHaveCount(1);
  await expect(thread.getByRole("listitem").first()).toContainText("First thought");
  await expect(thread.getByRole("listitem").first()).not.toContainText("second one");
  await expect(box).toHaveValue("and a second one"); // only what was sent is gone
  expect((await storedDrafts(page))[`task:${own}:comment`].text).toBe("and a second one");
  // And with nothing typed meanwhile the box is emptied, as before.
  await box.fill("Plain");
  await thread.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(thread.getByRole("listitem")).toHaveCount(2);
  await expect(box).toHaveValue("");
  expect((await storedDrafts(page))[`task:${own}:comment`]).toBeUndefined();
});

test("TEST-TT-072-03 a title typed back to the saved text, with spaces, leaves no phantom draft", async ({ page }) => {
  // TEST-TT-072-03 verifies REQ-TT-072-03.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /^Title: / }).click();
  await dialog.getByRole("textbox", { name: "Title" }).fill("Draft target   ");
  expect(Object.keys(await storedDrafts(page))).toEqual([`task:${taskId}:title`]);
  await page.keyboard.press("Enter"); // leaving the field: the trimmed text is the saved title
  await expect(dialog.getByRole("group", { name: "Title draft" })).toHaveCount(0);
  await expect(dialog.getByText(/^\d+ drafts?$/)).toHaveCount(0);
  expect(await storedDrafts(page)).toEqual({});
});

test("TEST-TT-072-03 an image dropped into a description, which arrives after the upload, is part of the draft", async ({ page }) => {
  // TEST-TT-072-03 verifies REQ-TT-072-03 together with TT-071's image insert.
  await page.goto(taskUrl());
  const dialog = page.getByRole("dialog");
  await typeDescription(page, "Look at this:");
  await dialog.getByRole("textbox", { name: "Description" }).evaluate(
    (el, data) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(data)], "board.png", { type: "image/png" }));
      el.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }));
    },
    [...stripes(120, 80)],
  );
  await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue(/!\[image\]\(\/api\/images\/[0-9a-f]{32}\)/);
  const kept = (await storedDrafts(page))[`task:${taskId}:description`].text as string;
  expect(kept).toMatch(/^Look at this:[\s\S]*!\[image\]\(\/api\/images\/[0-9a-f]{32}\)/);
});
