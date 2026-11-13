import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../../helpers";

// TT-072 on a phone: a draft is kept, shown with its state, and its actions are 44px touch targets with
// nothing scrolling sideways.

let seed: Seed;
let taskId: number;
test.beforeAll(async () => {
  seed = await seedProject("phone drafts");
  taskId = await seed.task("Phone draft target", "Todo", { description: "Saved on the desktop" });
});
test.afterAll(async () => {
  await seed.cleanup();
});

test("TEST-TT-072-16 draft actions are 44px high and the page does not scroll sideways", async ({ page }) => {
  // TEST-TT-072-16 verifies REQ-TT-072-16.
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Description. Click to edit" }).click();
  await dialog.getByRole("textbox", { name: "Description" }).fill("A long half-written thought typed on a phone, ".repeat(6));
  await dialog.getByRole("button", { name: "Close" }).first().click();
  await expect(page.getByLabel("You have an unsaved draft")).toHaveCount(1);

  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  const draft = dialog.getByRole("group", { name: "Description draft" });
  await expect(draft).toBeVisible();
  for (const name of ["Save description", "Continue editing description", "Discard description draft"]) {
    const box = await draft.getByRole("button", { name }).boundingBox();
    expect(Math.round(box!.height), name).toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const inside = await draft.evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(inside).toBeTruthy();
  await evidence(page, "phone-draft");

  // And the editor beside it.
  await draft.getByRole("button", { name: "Continue editing description" }).click();
  await expect(dialog.getByRole("button", { name: "Discard description draft" })).toBeVisible();
  const discard = await dialog.getByRole("button", { name: "Discard description draft" }).boundingBox();
  expect(Math.round(discard!.height)).toBeGreaterThanOrEqual(44);
});
