import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-020: board comparison and subtask progress on the Overview tab.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("analytics boards");
  const ops = await (await seed.api.post(`/api/projects/${seed.project.id}/boards`, { data: { name: "Ops" } })).json();
  const opsView = await (await seed.api.get(`/api/projects/${seed.project.id}/boards/${ops.slug}`)).json();
  const opsCol: Record<string, number> = Object.fromEntries(opsView.columns.map((c: { name: string; id: number }) => [c.name, c.id]));

  const parent = await seed.task("Release v1", "In Progress");
  for (const title of ["Write notes", "Tag the build"]) {
    const id = await seed.task(title, "Todo", { parent_id: parent });
    await seed.api.post(`/api/tasks/${id}/move`, { data: { column_id: seed.columns["Done"] } });
  }
  await seed.task("Fix login", "Todo");
  await seed.task("Rotate keys", "Todo", { column_id: opsCol["In Progress"] });
  await seed.task("Patch servers", "Todo", { column_id: opsCol["Backlog"] });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const analytics = (page: Page, query = "") => page.goto(`/p/${seed.project.slug}/analytics${query}`);
const table = (page: Page) => page.getByRole("table", { name: "Boards" });
const list = (page: Page) => page.getByRole("region", { name: "Tasks behind this number" });

test("the board table and the subtask card show, and every number opens its tasks", async ({ page }) => {
  // TEST-TT-020-06 verifies REQ-TT-020-06 (and REQ-TT-020-03 in the page).
  await analytics(page);
  await expect(table(page)).toBeVisible();
  const ops = table(page).getByRole("row", { name: /Ops/ });
  await expect(ops).toBeVisible();
  const open = ops.getByRole("button", { name: "Ops: open tasks, 2" });
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(list(page).getByRole("listitem")).toHaveCount(2);
  await expect(list(page)).toContainText("Rotate keys");
  await expect(list(page)).toContainText("Patch servers");

  const card = page.getByRole("region", { name: "Subtask progress" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("1 of 1");
  await card.getByRole("button", { name: /Ready to close: 1/ }).click();
  await expect(list(page).getByRole("listitem")).toHaveCount(1);
  await expect(list(page)).toContainText("Release v1");
  await evidence(page, "analytics-boards");
});

test("clicking a board row filters the page to that board", async ({ page }) => {
  // TEST-TT-020-04 verifies REQ-TT-020-04.
  await analytics(page);
  await table(page).getByRole("button", { name: "Show only Ops" }).click();
  await expect(page).toHaveURL(/board=ops/);
  await expect(table(page)).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Board" })).toHaveValue("ops");
  await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
});
