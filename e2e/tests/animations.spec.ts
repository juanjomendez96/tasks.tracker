import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("motion");
  await seed.task("Existing card", Object.keys(seed.columns)[0]);
});

test.afterAll(async () => {
  await seed.cleanup();
});

const board = (page: Page) => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
const animationOf = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    return el ? getComputedStyle(el).animationName : "missing";
  }, selector);
/** The visible body of a card (its sortable wrapper only carries drag transforms). */
const cardBody = (page: Page, title: string) =>
  page.evaluate((t) => {
    const wrapper = [...document.querySelectorAll('[aria-roledescription="sortable"]')].find((e) =>
      e.textContent?.includes(t),
    );
    return wrapper?.firstElementChild ? getComputedStyle(wrapper.firstElementChild).animationName : "missing";
  }, title);

test("dialogs and their backdrop animate in, and animate out before they go", async ({ page }) => {
  await board(page);
  await page.getByText("Existing card", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await animationOf(page, '[role="dialog"]')).not.toBe("none");
  expect(await animationOf(page, 'div.fixed.inset-0[data-state="open"]')).not.toBe("none");

  await page.keyboard.press("Escape");
  const closing = await page.evaluate(() => {
    const el = document.querySelector('[role="dialog"]');
    return el ? { state: el.getAttribute("data-state"), name: getComputedStyle(el).animationName } : null;
  });
  expect(closing).toMatchObject({ state: "closed" }); // still mounted while it animates out
  expect(closing!.name).not.toBe("none");
  await expect(dialog).toBeHidden();
});

test("a card that arrives live over SSE animates in", async ({ page }) => {
  await board(page);
  await expect(page.getByText("Existing card", { exact: true })).toBeVisible();
  await seed.task("Fresh card from Claude", Object.keys(seed.columns)[0]);
  await expect(page.getByText("Fresh card from Claude", { exact: true })).toBeVisible();
  expect(await cardBody(page, "Fresh card from Claude")).not.toBe("none");
  await evidence(page, "board-motion");
});

test("with reduced motion asked for, nothing animates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await board(page);
  await expect(page.getByText("Existing card", { exact: true })).toBeVisible();
  expect(await cardBody(page, "Existing card")).toBe("none");
  await page.getByText("Existing card", { exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await animationOf(page, '[role="dialog"]')).toBe("none");
});
