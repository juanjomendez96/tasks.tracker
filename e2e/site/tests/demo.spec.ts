import { type Locator, type Page, expect, test } from "@playwright/test";
import { evidence } from "../../helpers";

// The mini board in a browser: REQ-TT-077-03 to -05.
const board = (page: Page) => page.getByRole("region", { name: "Mini board" });
const lane = (page: Page, name: string) => board(page).getByRole("group", { name });
const card = (page: Page, title: string) => board(page).locator("article", { hasText: title });
const notice = (page: Page) => board(page).locator("p.notice");
const move = (page: Page, title: string) => page.getByLabel(`Move “${title}” to column`);

async function drag(page: Page, from: Locator, to: Locator) {
  await from.scrollIntoViewIfNeeded();
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + 30, a.y + 12);
  await page.mouse.down();
  await page.mouse.move(a.x + 40, a.y + 20, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + 60, { steps: 12 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await board(page).scrollIntoViewIfNeeded();
});

test("TEST-TT-077-03 verifies REQ-TT-077-03: the board has the four columns and the demo cards", async ({ page }) => {
  for (const name of ["Backlog", "In Progress", "Review", "Done"]) await expect(lane(page, name)).toBeVisible();
  await expect(lane(page, "Backlog").locator("article")).toHaveCount(2);
  await expect(lane(page, "Done").locator("article")).toHaveCount(1);
});

test("TEST-TT-077-03 verifies REQ-TT-077-03: a card dragged with the mouse lands in the other column", async ({ page }) => {
  await drag(page, card(page, "Interview three pilot customers"), lane(page, "In Progress"));
  await expect(lane(page, "In Progress").getByText("Interview three pilot customers")).toBeVisible();
  await expect(notice(page)).toHaveText("MER-015 moved to In Progress");
});

test("TEST-TT-077-03 verifies REQ-TT-077-03: a card moves with the keyboard alone and the move is announced", async ({ page }) => {
  const select = move(page, "Draft the launch checklist");
  await select.focus();
  await page.keyboard.type("In"); // type-ahead picks "In Progress"; the same keys work on every platform
  await expect(lane(page, "In Progress").getByText("Draft the launch checklist")).toBeVisible();
  await expect(notice(page)).toHaveText("MER-014 moved to In Progress");
  await expect(move(page, "Draft the launch checklist")).toBeFocused(); // focus follows the card
});

test("TEST-TT-077-04 verifies REQ-TT-077-04: a refused move stays put and says why", async ({ page }) => {
  await move(page, "Design the onboarding emails").selectOption({ label: "Done" });
  await expect(lane(page, "In Progress").getByText("Design the onboarding emails")).toBeVisible();
  await expect(lane(page, "Done").getByText("Design the onboarding emails")).toHaveCount(0);
  const message = notice(page);
  await expect(message).toHaveText("Can't move MER-011 to Done: add an output");
  await expect(message).toBeVisible();
  await evidence(page, "site-refused-move");
});

test("TEST-TT-077-04 verifies REQ-TT-077-04: a dragged card is refused too", async ({ page }) => {
  await drag(page, card(page, "Design the onboarding emails"), lane(page, "Done"));
  await expect(notice(page)).toContainText("Can't move MER-011 to Done");
  await expect(lane(page, "In Progress").getByText("Design the onboarding emails")).toBeVisible();
});

test("TEST-TT-077-04 verifies REQ-TT-077-04: a card with an output may enter Done", async ({ page }) => {
  await move(page, "Write the pricing page copy").selectOption({ label: "Done" });
  await expect(lane(page, "Done").getByText("Write the pricing page copy")).toBeVisible();
});

test("TEST-TT-077-05 verifies REQ-TT-077-05: a card opens its task view and a comment lasts until reload", async ({ page }) => {
  const open = card(page, "Design the onboarding emails").getByRole("button", { name: "Design the onboarding emails" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Design the onboarding emails" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Three short emails for the first week")).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Subtasks" })).toBeVisible();
  await expect(dialog.getByRole("checkbox", { name: "Welcome email" })).toBeChecked();
  await expect(dialog.getByText("Keep them under 120 words each.")).toBeVisible();
  await dialog.getByLabel("Add a comment").fill("Send the first one on Monday.");
  await dialog.getByRole("button", { name: "Add comment" }).click();
  await expect(dialog.getByText("Send the first one on Monday.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused(); // focus returns to the card

  await page.reload();
  await card(page, "Design the onboarding emails").getByRole("button", { name: "Design the onboarding emails" }).click();
  await expect(page.getByText("Send the first one on Monday.")).toHaveCount(0);
});

test("TEST-TT-077-04 verifies REQ-TT-077-04: setting an output in the task view lets the card reach Done", async ({ page }) => {
  await card(page, "Design the onboarding emails").getByRole("button", { name: "Design the onboarding emails" }).click();
  const dialog = page.getByRole("dialog", { name: "Design the onboarding emails" });
  await dialog.getByLabel("Set an output").fill("Three emails, ready to send.");
  await dialog.getByRole("button", { name: "Save output" }).click();
  await expect(dialog.getByText("Three emails, ready to send.")).toBeVisible();
  await expect(dialog.getByRole("status")).toHaveText("Output set on MER-011");
  await dialog.getByRole("button", { name: "Add comment" }).click(); // empty: says so, inside the dialog
  await expect(dialog.getByRole("status")).toHaveText("Write a comment first");
  await page.keyboard.press("Escape");
  await move(page, "Design the onboarding emails").selectOption({ label: "Done" });
  await expect(lane(page, "Done").getByText("Design the onboarding emails")).toBeVisible();
});

test("TEST-TT-077-03 verifies REQ-TT-077-03: the Move to select is compact and quiet on a desktop", async ({ page }) => {
  const select = move(page, "Draft the launch checklist");
  const box = (await select.boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(36);
  expect(await select.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeLessThanOrEqual(14.5);
  await expect(card(page, "Draft the launch checklist").getByText("Move to", { exact: false }).first()).toBeVisible();
});
