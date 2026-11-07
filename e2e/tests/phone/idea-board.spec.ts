import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../../helpers";

// Runs on the phone project only (tests/phone). TT-058: the ideas board on a phone, as the task board
// (TT-052): one column at a time, a column switcher, and a status picker on each card.

let seed: Seed;
let id: number;

test.beforeAll(async () => {
  seed = await seedProject("phone idea board");
  const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "Explore me from the phone" } });
  id = (await made.json()).id;
  await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "Another new idea" } });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const lane = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("the ideas board shows one status at a time, with a switcher and a status picker", async ({ page }) => {
  // TEST-TT-058-09 verifies REQ-TT-058-09.
  await page.goto(`/p/${seed.project.slug}/ideas?view=board`);
  const nav = page.getByRole("navigation", { name: "Columns" });
  await expect(nav.getByRole("button", { name: "New 2" })).toHaveAttribute("aria-current", "true");
  await expect(nav.getByRole("button", { name: "Exploring 0" })).toBeVisible();
  const width = await lane(page, "New").evaluate((el) => el.getBoundingClientRect().width);
  const box = await lane(page, "New").evaluate((el) => (el.parentElement as HTMLElement).clientWidth);
  expect(width).toBeGreaterThan(box * 0.85);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(sideways).toBe(false);
  await evidence(page, "phone-idea-board");

  await page.getByLabel("Move “Explore me from the phone” to status").selectOption("exploring");
  await expect
    .poll(async () => ((await (await seed.api.get(`/api/ideas/${id}`)).json()) as { status: string }).status)
    .toBe("exploring");
  await nav.getByRole("button", { name: "Exploring 1" }).click();
  await expect(lane(page, "Exploring")).toBeInViewport({ ratio: 0.9 });
  await expect(lane(page, "Exploring")).toContainText("Explore me from the phone");
  await evidence(page, "phone-idea-board-exploring");
});
