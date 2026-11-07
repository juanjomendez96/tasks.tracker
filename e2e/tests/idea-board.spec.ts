import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-058: the ideas board, one column per status; dragging a card changes its status.

let seed: Seed;
const ids: Record<string, number> = {};

async function makeIdea(title: string, status?: string, problem = "") {
  const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title, problem } });
  const id = (await made.json()).id as number;
  if (status) await seed.api.patch(`/api/ideas/${id}`, { data: { status } });
  ids[title] = id;
}

test.beforeAll(async () => {
  seed = await seedProject("idea board");
  await makeIdea("Drag me to exploring", undefined, "Ideas need a **status** at a glance.");
  await makeIdea("Drop me on tasks", "exploring");
  await makeIdea("Already promoted");
  await seed.api.post(`/api/ideas/${ids["Already promoted"]}/promote`, { data: {} });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const lane = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const status = async (title: string) =>
  ((await (await seed.api.get(`/api/ideas/${ids[title]}`)).json()) as { status: string }).status;

async function drag(page: Page, title: string, to: string) {
  // A live refresh from the previous drag can redraw the lanes between measuring and dropping
  // under the full parallel suite; callers that expect a dialog retry the whole drag (toPass).
  const from = (await page.getByRole("button", { name: title, exact: true }).boundingBox())!;
  const target = (await lane(page, to).boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 30, { steps: 5 });
  await page.mouse.move(target.x + target.width / 2, target.y + 80, { steps: 15 });
  await page.mouse.up();
}

test("the board has a column per status; dragging changes the status, with Make tasks and a question where it matters", async ({ page }) => {
  // TEST-TT-058-08 verifies REQ-TT-058-08; TEST-TT-058-10 verifies REQ-TT-058-10 (columns).
  await page.goto(`/p/${seed.project.slug}/ideas`);
  await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "Board" }).click();
  await expect(page).toHaveURL(/view=board/);
  for (const name of ["New", "Exploring", "Turned into tasks", "Discarded"]) await expect(lane(page, name)).toBeVisible();
  await expect(lane(page, "Discarded")).toContainText("Nothing discarded.");
  await expect(lane(page, "New")).toContainText("Drag me to exploring");
  await expect(lane(page, "Turned into tasks")).toContainText("1 task · 0 done");
  await evidence(page, "idea-board");

  await drag(page, "Drag me to exploring", "Exploring");
  await expect.poll(() => status("Drag me to exploring")).toBe("exploring");
  await expect(lane(page, "Exploring")).toContainText("Drag me to exploring");

  // Turned into tasks opens Make tasks; cancelling leaves the idea where it was.
  const make = page.getByRole("dialog", { name: "Make tasks from idea" });
  await expect(async () => {
    await drag(page, "Drop me on tasks", "Turned into tasks");
    await expect(make).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15000 });
  await make.getByRole("button", { name: "Cancel" }).click();
  expect(await status("Drop me on tasks")).toBe("exploring");
  await expect(lane(page, "Exploring")).toContainText("Drop me on tasks");

  // Leaving Turned into tasks asks first.
  const ask = page.getByRole("dialog", { name: /out of Turned into tasks/ });
  const dragUntilAsked = () =>
    expect(async () => {
      await drag(page, "Already promoted", "Discarded");
      await expect(ask).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15000 });
  await dragUntilAsked();
  await evidence(page, "idea-board-leave-confirm");
  await ask.getByRole("button", { name: "Cancel" }).click();
  expect(await status("Already promoted")).toBe("promoted");
  await dragUntilAsked();
  await ask.getByRole("button", { name: "Move to Discarded" }).click();
  await expect.poll(() => status("Already promoted")).toBe("discarded");

  await page.reload();
  await expect(lane(page, "Discarded")).toContainText("Already promoted");
});

test("the board and the list in dark mode", async ({ page }) => {
  // TEST-TT-058-08 verifies REQ-TT-058-08 (the look in dark mode; the mode follows the system by default).
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`/p/${seed.project.slug}/ideas?view=board`);
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(lane(page, "Exploring")).toContainText("Drop me on tasks");
  await evidence(page, "idea-board-dark");
  await page.getByRole("group", { name: "Layout" }).getByRole("button", { name: "List" }).click();
  await page.getByRole("tab", { name: /^All/ }).click();
  await expect(page.getByRole("button", { name: "Status: Discarded" })).toBeVisible();
  await evidence(page, "idea-status-list-dark");
});
