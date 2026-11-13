import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../../helpers";
import { stripes } from "../../png";

// TT-071 on a phone: "Add image" opens the device's picker for the four image types.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("phone images");
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("a photo picked on a phone is added to the description", async ({ page }) => {
  // TEST-TT-071-14 verifies REQ-TT-071-14.
  const id = await seed.task("Broken tile in the hall", "Todo");
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${id}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Description. Click to edit" }).click();
  const add = dialog.getByRole("button", { name: "Add image" }).first(); // the description's, above the comment box's
  const box = await add.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await expect(dialog.locator("input[type=file]").first()).toHaveAttribute("accept", "image/png,image/jpeg,image/gif,image/webp");

  const chooser = page.waitForEvent("filechooser");
  await add.click();
  await (await chooser).setFiles({ name: "IMG_0001.png", mimeType: "image/png", buffer: stripes(600, 400) });
  await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue(/!\[image\]\(\/api\/images\/[0-9a-f]{32}\)/);
  await dialog.getByRole("button", { name: "Save description" }).click();
  const img = dialog.getByRole("button", { name: "Open image" }).getByRole("img");
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  const width = await img.evaluate((el) => el.getBoundingClientRect().width);
  expect(width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await evidence(page, "phone-image");
});
