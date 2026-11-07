import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../../helpers";

// Column rules on a phone (TT-056): the Move picker refuses a column the card may not enter.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("phone rules");
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("the column picker refuses a move that breaks a column rule, with the reason", async ({ page }) => {
  // TEST-TT-056-29 verifies REQ-TT-056-29.
  const id = await seed.task("No output yet", "Backlog");
  const boards = await (await seed.api.get(`/api/projects/${seed.project.id}/boards`)).json();
  const res = await seed.api.put(`/api/boards/${boards[0].id}/rules`, {
    data: { rules: { output: { columns: [seed.columns.Done] } } },
  });
  expect(res.ok(), await res.text()).toBeTruthy();

  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const picker = page.getByLabel("Move “No output yet” to column");
  await expect(picker.locator("option", { hasText: "Done (not allowed)" })).toHaveCount(1);
  await picker.selectOption({ label: "Done (not allowed)" });
  await expect(page.getByRole("alert")).toContainText("add an output");
  await evidence(page, "phone-column-rules-picker");
  const column = ((await (await seed.api.get(`/api/tasks/${id}`)).json()) as { column_id: number }).column_id;
  expect(column).toBe(seed.columns.Backlog);
});

test("skipping a ruled column is no way in: the picker refuses every later column", async ({ page }) => {
  // TEST-TT-067-10 verifies REQ-TT-067-11: the evidence's rule, an assignee from Todo on.
  const id = await seed.task("Unassigned work", "Backlog");
  const boards = await (await seed.api.get(`/api/projects/${seed.project.id}/boards`)).json();
  const later = ["Todo", "In Progress", "Review", "Done"].map((c) => seed.columns[c]);
  const res = await seed.api.put(`/api/boards/${boards[0].id}/rules`, {
    data: { rules: { assignee: { columns: later } } },
  });
  expect(res.ok(), await res.text()).toBeTruthy();

  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const picker = page.getByLabel("Move “Unassigned work” to column");
  for (const name of ["Todo", "In Progress", "Review", "Done"])
    await expect(picker.locator("option", { hasText: `${name} (not allowed)` })).toHaveCount(1);
  await picker.selectOption({ label: "In Progress (not allowed)" });
  await expect(page.getByRole("alert")).toContainText("assign it to someone");
  const column = ((await (await seed.api.get(`/api/tasks/${id}`)).json()) as { column_id: number }).column_id;
  expect(column).toBe(seed.columns.Backlog);
});
