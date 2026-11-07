import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../helpers";

// TT-058: each idea's status at a glance on the Ideas list: badges, a status menu, tabs with counts,
// task progress and Done, a clean problem preview, empty states and the inventor filter.

let seed: Seed;
const ids: Record<string, number> = {};
let tasks: { id: number; key: string }[] = [];

async function makeIdea(title: string, extra: Record<string, unknown> = {}, status?: string) {
  const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title, ...extra } });
  expect(made.ok(), await made.text()).toBeTruthy();
  const id = (await made.json()).id as number;
  if (status) expect((await seed.api.patch(`/api/ideas/${id}`, { data: { status } })).ok()).toBeTruthy();
  ids[title] = id;
  return id;
}

test.beforeAll(async () => {
  seed = await seedProject("idea status");
  await makeIdea("Status badge idea", {
    problem: "**Rows:** a row has no badge\n- one\n- two\n\nSee [the doc](https://example.com) and `code`.",
    tags: ["ui"],
  });
  await makeIdea("Exploring idea", {}, "exploring");
  await makeIdea("Discarded idea", {}, "discarded");
  const promoted = await makeIdea("Promoted idea");
  const made = await seed.api.post(`/api/ideas/${promoted}/promote`, {
    data: { column_id: seed.columns["To Do"] ?? Object.values(seed.columns)[0], titles: ["First part", "Second part"] },
  });
  expect(made.ok(), await made.text()).toBeTruthy();
  tasks = await made.json();
});

test.afterAll(async () => {
  await seed.cleanup();
});

const ideasPage = (page: Page, query = "") => page.goto(`/p/${seed.project.slug}/ideas${query}`);
const row = (page: Page, title: string) => page.getByRole("listitem").filter({ hasText: title });
const status = async (title: string) =>
  ((await (await seed.api.get(`/api/ideas/${ids[title]}`)).json()) as { status: string }).status;
const doneColumn = () => seed.columns["Done"];

test("every idea shows its status badge, and the tabs show their counts", async ({ page }) => {
  // TEST-TT-058-01 verifies REQ-TT-058-01; TEST-TT-058-05 verifies REQ-TT-058-05.
  await ideasPage(page);
  const tabs = page.getByRole("tablist", { name: "Idea status" });
  await expect(tabs.getByRole("tab", { name: "Open 2" })).toHaveAttribute("aria-selected", "true");
  await expect(tabs.getByRole("tab", { name: "New 1" })).toBeVisible();
  await expect(tabs.getByRole("tab", { name: "Exploring 1" })).toBeVisible();
  await expect(tabs.getByRole("tab", { name: /Turned into tasks 1/ })).toBeVisible();
  await expect(tabs.getByRole("tab", { name: "Discarded 1" })).toBeVisible();
  await expect(tabs.getByRole("tab", { name: "All 4" })).toBeVisible();
  await expect(row(page, "Promoted idea")).toHaveCount(0);

  await tabs.getByRole("tab", { name: /^All/ }).click();
  await expect(page).toHaveURL(/tab=all/);
  await expect(row(page, "Status badge idea").getByRole("button", { name: "Status: New" })).toBeVisible();
  await expect(row(page, "Exploring idea").getByRole("button", { name: "Status: Exploring" })).toBeVisible();
  await expect(row(page, "Promoted idea").getByRole("button", { name: "Status: Turned into tasks" })).toBeVisible();
  await expect(row(page, "Discarded idea").getByRole("button", { name: "Status: Discarded" })).toBeVisible();
  await evidence(page, "idea-status-list");

  await page.reload();
  await expect(tabs.getByRole("tab", { name: /^All/ })).toHaveAttribute("aria-selected", "true");
  await tabs.getByRole("tab", { name: /^Exploring/ }).click();
  await expect(row(page, "Exploring idea")).toBeVisible();
  await expect(row(page, "Status badge idea")).toHaveCount(0);

  // The dialog shows the same badge as its status picker.
  await row(page, "Exploring idea").getByRole("button", { name: /Exploring idea/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Status", { exact: true })).toHaveValue("exploring");
  await expect(dialog.locator('[data-status="exploring"]')).toBeVisible();
});

test("the badge menu changes the status; Turned into tasks opens Make tasks, and leaving it asks first", async ({ page }) => {
  // TEST-TT-058-03 verifies REQ-TT-058-03.
  const title = "Menu idea";
  await makeIdea(title);
  await ideasPage(page);
  await row(page, title).getByRole("button", { name: "Status: New" }).click();
  await page.getByRole("menuitemradio", { name: "Exploring" }).click();
  await expect.poll(() => status(title)).toBe("exploring");

  await row(page, title).getByRole("button", { name: "Status: Exploring" }).click();
  await page.getByRole("menuitemradio", { name: "Turned into tasks" }).click();
  const make = page.getByRole("dialog", { name: "Make tasks from idea" });
  await expect(make).toBeVisible();
  await make.getByRole("button", { name: "Cancel" }).click();
  await expect(make).toHaveCount(0);
  expect(await status(title)).toBe("exploring");

  await row(page, title).getByRole("button", { name: "Status: Exploring" }).click();
  await page.getByRole("menuitemradio", { name: "Turned into tasks" }).click();
  await make.getByRole("button", { name: "Create task" }).click();
  await make.getByRole("button", { name: "Done" }).click();
  await expect.poll(() => status(title)).toBe("promoted");

  await page.getByRole("tab", { name: /^Turned into tasks/ }).click();
  await row(page, title).getByRole("button", { name: "Status: Turned into tasks" }).click();
  await page.getByRole("menuitemradio", { name: "Exploring" }).click();
  const ask = page.getByRole("dialog", { name: /out of Turned into tasks/ });
  await expect(ask).toContainText("task stays");
  await evidence(page, "idea-status-leave-confirm");
  await ask.getByRole("button", { name: "Cancel" }).click();
  expect(await status(title)).toBe("promoted");

  await row(page, title).getByRole("button", { name: "Status: Turned into tasks" }).click();
  await page.getByRole("menuitemradio", { name: "Exploring" }).click();
  await ask.getByRole("button", { name: "Move to Exploring" }).click();
  await expect.poll(() => status(title)).toBe("exploring");
});

test("an idea turned into tasks shows their progress with links, and Done once they all are", async ({ page }) => {
  // TEST-TT-058-07 verifies REQ-TT-058-07.
  await ideasPage(page, "?tab=promoted");
  const promoted = row(page, "Promoted idea");
  await expect(promoted.getByText("2 tasks · 0 done")).toBeVisible();
  const link = promoted.getByRole("link", { name: tasks[0].key });
  await expect(link).toHaveAttribute("href", new RegExp(`\\?task=${tasks[0].id}$`));

  await seed.api.post(`/api/tasks/${tasks[0].id}/move`, { data: { column_id: doneColumn() } });
  await expect(promoted.getByText("2 tasks · 1 done")).toBeVisible();
  await seed.api.post(`/api/tasks/${tasks[1].id}/move`, { data: { column_id: doneColumn() } });
  await expect(promoted.getByRole("button", { name: "Status: Done" })).toBeVisible();
  await expect(promoted.getByText("2 tasks · 2 done")).toBeVisible();
  await expect(page.getByRole("tab", { name: /Turned into tasks/ })).toContainText("1 done");
  expect(await status("Promoted idea")).toBe("promoted"); // Done is shown, never stored
  await evidence(page, "idea-status-done");

  await link.click();
  await expect(page).toHaveURL(new RegExp(`/b/${seed.boardSlug}\\?task=${tasks[0].id}`));
});

test("the problem preview is clean text, three lines at most", async ({ page }) => {
  // TEST-TT-058-12 verifies REQ-TT-058-12.
  await ideasPage(page);
  const preview = row(page, "Status badge idea").getByTestId("idea-preview");
  await expect(preview).toBeVisible();
  const text = await preview.innerText();
  expect(text).not.toContain("**");
  expect(text).not.toContain("`");
  expect(text).not.toContain("](");
  expect(text.split("\n").slice(0, 3)).toEqual(["Rows: a row has no badge", "• one", "• two"]);
  const lines = await preview.evaluate((el) => Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)));
  expect(lines).toBeLessThanOrEqual(3);
});

test("each tab says what is missing when it is empty", async ({ page }) => {
  // TEST-TT-058-10 verifies REQ-TT-058-10 (tabs).
  const empty = await seedProject("idea status empty");
  try {
    await page.goto(`/p/${empty.project.slug}/ideas?tab=exploring`);
    await expect(page.getByText("Nothing being explored yet.")).toBeVisible();
    await page.getByRole("tab", { name: /^Discarded/ }).click();
    await expect(page.getByText("Nothing discarded.")).toBeVisible();
  } finally {
    await empty.cleanup();
  }
});

test("the inventor filter narrows the list and the counts", async ({ page }) => {
  // TEST-TT-058-11 verifies REQ-TT-058-11.
  await makeIdea("Nobody's idea", { inventor_id: null });
  await ideasPage(page, "?tab=all");
  await expect(row(page, "Nobody's idea")).toBeVisible();
  await page.getByLabel("Filter by inventor").selectOption(runAccount().username);
  await expect(page).toHaveURL(new RegExp(`inventor=${runAccount().username.replace(".", "\\.")}`));
  await expect(row(page, "Nobody's idea")).toHaveCount(0);
  await expect(row(page, "Exploring idea")).toBeVisible();
  const all = (await (await seed.api.get(`/api/ideas/counts?project=${seed.project.id}`)).json()).all as number;
  await expect(page.getByRole("tab", { name: /^All/ })).toHaveText(new RegExp(`^All\\s*${all - 1}$`));
});
