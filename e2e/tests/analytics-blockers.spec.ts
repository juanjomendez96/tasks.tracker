import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-019: the Blockers tab of Analytics.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("blockers");
  const blocker = await seed.task("Release the API", "Todo");
  const finished = await seed.task("Ship the client", "Backlog");
  const waiting = await seed.task("Write the guide", "Backlog");
  for (const blocked of [finished, waiting]) {
    const r = await seed.api.post(`/api/tasks/${blocker}/links`, { data: { other_id: blocked, kind: "blocks" } });
    expect(r.ok(), await r.text()).toBe(true);
  }
  // Finished while still blocked: it joins the sample with some time blocked.
  await seed.api.post(`/api/tasks/${finished}/move`, { data: { column_id: seed.columns["Done"] } });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const tile = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
const list = (page: Page) => page.getByRole("region", { name: "Tasks behind this number" });

test("the Blockers tab shows time blocked, blocked per week and top blockers", async ({ page }) => {
  // TEST-TT-019-09 verifies REQ-TT-019-03, REQ-TT-019-04 and REQ-TT-019-05 in the browser.
  await page.goto(`/p/${seed.project.slug}/analytics`);
  await page.getByRole("tab", { name: "Blockers" }).click();
  await expect(page).toHaveURL(/tab=blockers/);

  await expect(tile(page, "Ever blocked").locator("strong")).toHaveText("1");
  await expect(tile(page, "Ever blocked")).toContainText("100%");
  await expect(tile(page, "Time blocked").locator("strong")).toHaveText(/^\d+(\.\d)? d$/);

  const chart = page.getByRole("img", { name: "Blocked tasks per week" });
  await expect(chart).toHaveAttribute("data-ready", "true");

  const top = page.getByRole("table", { name: "Top blockers" });
  const row = top.getByRole("row", { name: /Release the API/ });
  await expect(row).toContainText("1");
  await evidence(page, "analytics-blockers");

  await tile(page, "Ever blocked").click();
  await expect(list(page).getByRole("listitem")).toHaveCount(1);
  await expect(list(page)).toContainText("Ship the client");
  await expect(list(page)).toContainText("d blocked");

  // A row opens the blocker itself, in the usual task dialog.
  await row.getByRole("button", { name: "Release the API" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Release the API", { exact: true }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await tile(page, "Blocking now").click();
  await expect(list(page).getByRole("listitem")).toHaveCount(1);
  await expect(list(page)).toContainText("Release the API");

  // The tab is kept in the URL: a reload comes back to it.
  await page.reload();
  await expect(page.getByRole("tab", { name: "Blockers" })).toHaveAttribute("aria-selected", "true");
});
