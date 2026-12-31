import { expect, test } from "@playwright/test";
import { evidence } from "../../helpers";

const settled = (page: import("@playwright/test").Page) =>
  page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));

// A 375 px phone: REQ-TT-077-11 (no sideways scroll) and the core flows. Runs on the `phone` project only.
test.use({ viewport: { width: 375, height: 812 } });

test("TEST-TT-077-11 verifies REQ-TT-077-11: no sideways scroll at 375 px, light and dark", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.querySelectorAll("img").forEach((i) => (i.loading = "eager")));
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await wide()).toBeLessThanOrEqual(0);
  await settled(page);
  await evidence(page, "site-phone-light");
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("radio", { name: "Dark" }).check();
  await page.keyboard.press("Escape");
  expect(await wide()).toBeLessThanOrEqual(0);
  await settled(page);
  await evidence(page, "site-phone-dark");
});

test("TEST-TT-077-11 verifies REQ-TT-077-11 and TEST-TT-080-02 verifies REQ-TT-080-05: the demo works on a phone under a subpath", async ({ page }) => {
  await page.goto("/some/sub/path/");
  const board = page.getByRole("region", { name: "Mini board" });
  await board.scrollIntoViewIfNeeded();
  await page.getByLabel("Move “Draft the launch checklist” to column").selectOption({ label: "In Progress" });
  await expect(board.getByRole("group", { name: "In Progress" }).getByText("Draft the launch checklist")).toBeVisible();
  await page.getByRole("button", { name: "Step" }).click();
  await expect(page.getByRole("log", { name: "Claude session" })).toContainText("create_task");
  await evidence(page, "site-pages-phone");
  // The board scrolls inside its own box, never the page.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("TEST-TT-077-11 verifies REQ-TT-077-11: touch targets are at least 44 px", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Theme", "Play", "Step", "Restart"]) {
    const box = await page.getByRole("button", { name }).first().boundingBox();
    expect(box!.height, name).toBeGreaterThanOrEqual(44);
  }
});

test("TEST-TT-077-11 verifies REQ-TT-077-11: card titles and the task view's controls are at least 44 px", async ({ page }) => {
  await page.goto("/");
  const title = page.getByRole("button", { name: "Design the onboarding emails" });
  await title.scrollIntoViewIfNeeded();
  expect((await title.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await title.click();
  const dialog = page.getByRole("dialog");
  expect((await dialog.getByRole("button", { name: "Close" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await dialog.getByRole("checkbox", { name: "Welcome email" }).locator("xpath=..").boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("TEST-TT-077-03 verifies REQ-TT-077-03: the Move to select is at least 44 px on a phone", async ({ page }) => {
  await page.goto("/");
  const select = page.getByLabel("Move “Draft the launch checklist” to column");
  await select.scrollIntoViewIfNeeded();
  expect((await select.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
