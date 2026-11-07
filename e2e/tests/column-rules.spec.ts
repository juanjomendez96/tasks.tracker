import { type Page, type Request, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../helpers";

// Column rules (TT-056): project admins set them per board; a drag into a column the card may not
// enter shows it as not allowed and is refused. TT-067: edits are a draft until Save, Save lists every
// difference, the editor says what a rule means and warns when a column can be skipped.

let seed: Seed;
let boardId: number;

test.beforeAll(async () => {
  seed = await seedProject("column rules");
  boardId = (await (await seed.api.get(`/api/projects/${seed.project.id}/boards`)).json())[0].id;
});

test.afterAll(async () => {
  await seed.cleanup();
});

type Rules = Record<string, { columns: number[]; value: unknown }>;
const rulesNow = async (): Promise<Rules> => {
  const view = await (await seed.api.get(`/api/projects/${seed.project.id}/boards/${seed.boardSlug}`)).json();
  return view.board.rules as Rules;
};
const setRules = async (rules: Record<string, { columns: number[]; value?: unknown }>) => {
  const res = await seed.api.put(`/api/boards/${boardId}/rules`, { data: { rules } });
  expect(res.ok(), await res.text()).toBeTruthy();
};
const lane = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const columnOf = async (id: number) => ((await (await seed.api.get(`/api/tasks/${id}`)).json()) as { column_id: number }).column_id;
const rulesPage = async (page: Page) => {
  await page.goto(`/p/${seed.project.slug}/settings?board=${seed.boardSlug}#rules`);
  await expect(rule(page, "Output")).toBeVisible();
};
const rule = (page: Page, label: string) => page.getByRole("group", { name: label, exact: true });
const tick = (page: Page, label: string, column: string) => rule(page, label).getByRole("checkbox", { name: column, exact: true });
/** Every PUT of the rules this page sends, to count them. */
const rulePuts = (page: Page) => {
  const puts: Request[] = [];
  page.on("request", (r) => r.method() === "PUT" && r.url().includes("/rules") && puts.push(r));
  return puts;
};
const saveDialog = (page: Page) => page.getByRole("dialog", { name: "Save rule changes?" });

test("a project admin sets column rules in Settings and in the column options", async ({ page }) => {
  // TEST-TT-056-27 verifies REQ-TT-056-27 (saving through TT-067's Save, REQ-TT-067-01).
  await setRules({});
  await rulesPage(page);
  await tick(page, "Output", "Done").check();
  await tick(page, "Description", "Review").check();
  await rule(page, "Description").getByLabel("Minimum length").fill("20");
  await rule(page, "Description").getByLabel("Minimum length").blur();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await saveDialog(page).getByRole("button", { name: "Save rules" }).click();
  await expect.poll(async () => (await rulesNow()).output?.columns).toEqual([seed.columns.Done]);
  await expect.poll(async () => (await rulesNow()).description).toEqual({ columns: [seed.columns.Review], value: 20 });
  await evidence(page, "column-rules-settings");

  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await page.getByRole("button", { name: "Column options for Done" }).click();
  const dialog = page.getByRole("dialog", { name: "Column Done", exact: true });
  const rules = dialog.getByRole("group", { name: "Rules for Done" });
  await expect(rules.getByRole("checkbox", { name: "Output" })).toBeChecked();
  await rules.getByRole("checkbox", { name: "Comment" }).check();
  await rules.getByRole("checkbox", { name: "Output" }).uncheck();
  await expect(dialog.getByText("Unsaved changes")).toBeVisible();
  await evidence(page, "column-rules-column-options");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(saveDialog(page).getByRole("listitem")).toHaveText(["Turn on Comment for Done", "Turn off Output on Done"]);
  await saveDialog(page).getByRole("button", { name: "Save rules" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Rules saved");
  await expect.poll(async () => Object.keys(await rulesNow()).sort()).toEqual(["comment", "description"]);
});

test("quick ticks are kept exactly as clicked, and nothing is sent before Save; Discard drops them", async ({ page }) => {
  // TEST-TT-067-01 verifies REQ-TT-067-01: the flip of problem report 1. A save reaches the server late
  // and a board read answers a little late, as on a busy network, so the refetch after the first save
  // lands between later clicks with the rules saved so far and resets what was clicked since.
  await setRules({});
  await page.route(`**/api/boards/${boardId}/rules`, async (route) => {
    if (route.request().method() === "PUT") await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.route(`**/api/projects/${seed.project.id}/boards/${seed.boardSlug}`, async (route) => {
    const response = await route.fetch();
    await new Promise((r) => setTimeout(r, 200));
    await route.fulfill({ response });
  });
  await rulesPage(page);
  const puts = rulePuts(page);
  const clicks: [string, string][] = [
    ["Assignee", "Todo"],
    ["Assignee", "In Progress"],
    ["Description", "Todo"],
    ["Assignee", "Review"],
    ["Description", "Todo"], // off again: the last click wins
    ["Assignee", "Done"],
  ];
  for (const [label, column] of clicks) {
    await tick(page, label, column).click();
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(4500); // every late save and board read has landed
  for (const column of ["Todo", "In Progress", "Review", "Done"]) await expect(tick(page, "Assignee", column)).toBeChecked();
  await expect(tick(page, "Assignee", "Backlog")).not.toBeChecked();
  await expect(tick(page, "Description", "Todo")).not.toBeChecked();
  expect(puts).toHaveLength(0);
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await evidence(page, "rules-unsaved");

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await saveDialog(page).getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Rules saved" })).toBeVisible();
  expect(puts).toHaveLength(1);
  const saved = await rulesNow();
  expect(Object.keys(saved)).toEqual(["assignee"]);
  expect([...saved.assignee.columns].sort()).toEqual(
    ["Todo", "In Progress", "Review", "Done"].map((c) => seed.columns[c]).sort(),
  );
  await page.waitForTimeout(1500); // the save's own refetch changes nothing
  await expect(page.getByText("Unsaved changes")).toHaveCount(0);
  await expect(tick(page, "Assignee", "Done")).toBeChecked();

  // Discard goes back to the saved rules.
  await tick(page, "Output", "Done").check();
  await tick(page, "Assignee", "Todo").uncheck();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(tick(page, "Output", "Done")).not.toBeChecked();
  await expect(tick(page, "Assignee", "Todo")).toBeChecked();
  await expect(page.getByText("Unsaved changes")).toHaveCount(0);
  expect(puts).toHaveLength(1);
});

test("rules changed elsewhere keep the draft and offer a reload", async ({ page }) => {
  // TEST-TT-067-02 verifies REQ-TT-067-02.
  await setRules({});
  await rulesPage(page);
  await tick(page, "Output", "Review").check();
  await setRules({ comment: { columns: [seed.columns.Done] } });
  await expect(page.getByText("Rules were changed elsewhere — reload")).toBeVisible();
  await expect(tick(page, "Output", "Review")).toBeChecked();
  await expect(tick(page, "Comment", "Done")).not.toBeChecked();
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(tick(page, "Comment", "Done")).toBeChecked();
  await expect(tick(page, "Output", "Review")).not.toBeChecked();
  await expect(page.getByText("Unsaved changes")).toHaveCount(0);
  await expect(page.getByText("Rules were changed elsewhere — reload")).toHaveCount(0);
});

test("leaving with unsaved changes asks first", async ({ page }) => {
  // TEST-TT-067-03 verifies REQ-TT-067-03.
  await setRules({});
  const other = await seed.api.post(`/api/projects/${seed.project.id}/boards`, { data: { name: "Second" } });
  expect(other.ok()).toBeTruthy();
  await rulesPage(page);
  await tick(page, "Output", "Done").check();
  const ask = page.getByRole("dialog", { name: "Leave without saving?" });

  await page.getByRole("link", { name: "All ideas" }).click();
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/settings/);
  await expect(tick(page, "Output", "Done")).toBeChecked();

  // The board picker of Settings → Rules.
  await page.locator("#rules").getByRole("tab", { name: "Second" }).click();
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(tick(page, "Output", "Done")).toBeChecked();

  await page.getByRole("link", { name: "All ideas" }).click();
  await ask.getByRole("button", { name: "Leave" }).click();
  await expect(page).toHaveURL(/\/ideas/);
  expect(await rulesNow()).toEqual({});

  // Closing the column options dialog with a draft.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await page.getByRole("button", { name: "Column options for Done" }).click();
  const dialog = page.getByRole("dialog", { name: "Column Done", exact: true });
  await dialog.getByRole("group", { name: "Rules for Done" }).getByRole("checkbox", { name: "Comment" }).check();
  await page.keyboard.press("Escape");
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await ask.getByRole("button", { name: "Leave" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await rulesNow()).toEqual({});
});

test("Save lists every difference in plain words and sends one PUT; the history shows it", async ({ page }) => {
  // TEST-TT-067-04 verifies REQ-TT-067-04 and REQ-TT-067-06.
  await setRules({ assignee: { columns: [seed.columns.Todo] }, hard_wip: { columns: [seed.columns.Review] } });
  await rulesPage(page);
  const puts = rulePuts(page);
  await tick(page, "Description", "Todo").check();
  await tick(page, "Description", "In Progress").check();
  await rule(page, "Description").getByLabel("Minimum length").fill("20");
  await rule(page, "Description").getByLabel("Minimum length").blur();
  await tick(page, "Assignee", "In Progress").check();
  await tick(page, "Hard limit", "Review").uncheck();

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(saveDialog(page).getByRole("listitem")).toHaveText([
    "Turn on Description (at least 20 characters) for Todo, In Progress",
    "Assignee: add In Progress",
    "Turn off Hard limit on Review",
  ]);
  await evidence(page, "rules-save-summary");
  await saveDialog(page).getByRole("button", { name: "Cancel" }).click();
  expect(puts).toHaveLength(0);
  await expect(page.getByText("Unsaved changes")).toBeVisible();

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await saveDialog(page).getByRole("button", { name: "Save rules" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Rules saved" })).toBeVisible();
  expect(puts).toHaveLength(1);
  const history = page.getByRole("region", { name: "Recent rule changes" });
  await expect(history.getByRole("listitem").first()).toContainText(
    "Turned on Description (at least 20 characters) for Todo, In Progress; Assignee: added In Progress; turned off Hard limit on Review",
  );
  await expect(history.getByRole("listitem").first()).toContainText(runAccount().username);
  await history.scrollIntoViewIfNeeded();
  await evidence(page, "rules-history");
});

test("each rule says what it means, offers every column after one, and warns when a column can be skipped", async ({ page }) => {
  // TEST-TT-067-07 verifies REQ-TT-067-07, REQ-TT-067-08 and REQ-TT-067-09.
  await setRules({
    assignee: { columns: [seed.columns.Todo] },
    description: { columns: [seed.columns.Done], value: 20 },
  });
  await rulesPage(page);
  const assignee = rule(page, "Assignee");
  await expect(assignee).toContainText("A task must have an assignee to enter Todo.");
  await expect(assignee).toContainText(
    "Tasks can still reach In Progress, Review and Done without an assignee by skipping Todo.",
  );
  await expect(rule(page, "Description")).toContainText(
    "A task must have a description of at least 20 characters to enter Done.",
  );
  await expect(rule(page, "Description")).not.toContainText("by skipping");
  await expect(rule(page, "Hard limit").getByLabel(/every column after it/)).toHaveCount(0);

  await assignee.getByLabel("Assignee: this column and every column after it").selectOption({ label: "Todo" });
  for (const column of ["Todo", "In Progress", "Review", "Done"]) await expect(tick(page, "Assignee", column)).toBeChecked();
  await expect(tick(page, "Assignee", "Backlog")).not.toBeChecked();
  await expect(assignee).toContainText("A task must have an assignee to enter Todo, In Progress, Review, Done.");
  await expect(assignee).not.toContainText("by skipping");
  await page.getByRole("button", { name: "Discard" }).click();
});

test("a drag into a column the card may not enter shows it as not allowed and is refused", async ({ page }) => {
  // TEST-TT-056-28 verifies REQ-TT-056-28.
  await setRules({ output: { columns: [seed.columns.Done] } });
  const id = await seed.task("Needs an output first", "Review");
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const card = page.getByText("Needs an output first", { exact: true });
  const from = (await card.boundingBox())!;
  const to = (await lane(page, "Done").boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 30, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 15 });

  await expect(lane(page, "Done")).toHaveAttribute("data-refused", "true");
  await expect(lane(page, "Done")).toContainText("Not allowed");
  await expect(lane(page, "Done")).toContainText("add an output");
  await expect(lane(page, "Todo")).not.toHaveAttribute("data-refused", "true");
  await evidence(page, "column-rules-refused-drag");
  await page.mouse.up();

  await expect(page.getByRole("alert")).toContainText("add an output");
  await expect(lane(page, "Review")).toContainText("Needs an output first");
  expect(await columnOf(id)).toBe(seed.columns.Review);
});

test("a skipped column is no way in: the drag and Home's picker refuse a ruled column", async ({ page }) => {
  // TEST-TT-067-09 verifies REQ-TT-067-11: the rules of the evidence (an assignee from Todo on), and on
  // Home, where every task is assigned, a description rule.
  const later = ["Todo", "In Progress", "Review", "Done"].map((c) => seed.columns[c]);
  await setRules({ assignee: { columns: later }, description: { columns: later, value: 20 } });
  const id = await seed.task("Nobody owns this", "Backlog");
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const card = page.getByText("Nobody owns this", { exact: true });
  const from = (await card.boundingBox())!;
  const to = (await lane(page, "In Progress").boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 30, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 15 });
  await expect(lane(page, "In Progress")).toHaveAttribute("data-refused", "true");
  await expect(lane(page, "In Progress")).toContainText("assign it to someone");
  await page.mouse.up();
  await expect(page.getByRole("alert")).toContainText("assign it to someone");
  expect(await columnOf(id)).toBe(seed.columns.Backlog);

  const mine = await seed.task("Mine without a description", "Backlog", { assignee_id: runAccount().id });
  await page.goto("/");
  const picker = page.getByLabel("Column of Mine without a description");
  await expect(picker.getByRole("option", { name: "In Progress (not allowed)" })).toHaveCount(1);
  await picker.selectOption({ label: "In Progress (not allowed)" });
  await expect(page.getByText("write a description of at least 20 characters").first()).toBeVisible();
  expect(await columnOf(mine)).toBe(seed.columns.Backlog);
});
