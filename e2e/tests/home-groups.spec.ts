import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../helpers";

// TT-068: My tasks folds. Each group heading folds its group and keeps a count, Collapse all and Expand
// all fold or open them all, a long group shows 5 rows and "Show N more", a long list grouped by due
// date starts with Later and No due date folded, the folds survive a reload (this browser only), and a
// strip tile opens the groups that hold its tasks.

const seeds: Seed[] = [];
let big: Seed; // 8 tasks: one overdue, 3 later, 4 without a date
let small: Seed; // 6 tasks: 2 today, 4 without a date
let third: Seed; // 6 tasks: 3 this week, 3 later

const day = (offset: number) => {
  const d = new Date(Date.now() + offset * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test.beforeAll(async () => {
  const me = runAccount().id;
  big = await seedProject("groups big");
  small = await seedProject("groups small");
  third = await seedProject("groups third");
  seeds.push(big, small, third);
  const add = (seed: Seed, title: string, due: number | null) =>
    seed.task(title, "Todo", { assignee_id: me, ...(due === null ? {} : { due_date: day(due) }) });
  await add(big, "Late invoice", -3);
  for (let i = 1; i <= 3; i++) await add(big, `Big later ${i}`, 20 + i);
  for (let i = 1; i <= 4; i++) await add(big, `Big someday ${i}`, null);
  for (let i = 1; i <= 2; i++) await add(small, `Small today ${i}`, 0);
  for (let i = 1; i <= 4; i++) await add(small, `Small someday ${i}`, null);
  for (let i = 1; i <= 3; i++) await add(third, `Third soon ${i}`, 2 + i);
  for (let i = 1; i <= 3; i++) await add(third, `Third later ${i}`, 30 + i);
});

test.afterAll(async () => {
  for (const seed of seeds) await seed.cleanup();
});

const tasks = (page: Page) => page.getByRole("region", { name: "My tasks" });
const row = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`^Open \\S+ ${title}$`) });
/** A group's heading button: "Project › Board · n" or "Later · n". */
const heading = (page: Page, title: string) => tasks(page).getByRole("button", { name: new RegExp(`^${escape(title)} · \\d+$`) });
const groupOf = (seed: Seed) => `${seed.project.name} › `;
const projectHeading = (page: Page, seed: Seed) =>
  tasks(page).getByRole("button", { name: new RegExp(`^${escape(groupOf(seed))}.+ · \\d+$`) });

test("a group heading folds its group, keeps its count, and stays folded after a reload", async ({ page }) => {
  // TEST-TT-068-04 verifies REQ-TT-068-04.
  await page.goto("/");
  const head = projectHeading(page, small);
  await expect(head).toHaveAccessibleName(/ · 6$/);
  await expect(head).toHaveAttribute("aria-expanded", "true");
  const list = page.locator(`[id="${await head.getAttribute("aria-controls")}"]`);
  await expect(list.getByRole("button", { name: /^Open \S+ Small today 1$/ })).toBeVisible();

  await head.click();
  await expect(head).toHaveAttribute("aria-expanded", "false");
  await expect(head).toHaveAccessibleName(/ · 6$/); // the count stays on the folded heading
  await expect(row(page, "Small today 1")).toBeHidden();
  await expect(row(page, "Late invoice")).toBeVisible(); // other groups stay open

  await page.reload(); // remembered in this browser
  await expect(projectHeading(page, small)).toHaveAttribute("aria-expanded", "false");
  await expect(row(page, "Small today 1")).toBeHidden();
  await projectHeading(page, small).click();
  await expect(row(page, "Small today 1")).toBeVisible();
});

test("Collapse all and Expand all fold and open every group", async ({ page }) => {
  // TEST-TT-068-04 verifies REQ-TT-068-04.
  await page.goto("/");
  await expect(row(page, "Late invoice")).toBeVisible();
  await tasks(page).getByRole("button", { name: "Collapse all" }).click();
  for (const seed of seeds) await expect(projectHeading(page, seed)).toHaveAttribute("aria-expanded", "false");
  await expect(tasks(page).getByRole("button", { name: /^Open / })).toHaveCount(0);
  await page.reload();
  await expect(projectHeading(page, big)).toHaveAttribute("aria-expanded", "false");
  await tasks(page).getByRole("button", { name: "Expand all" }).click();
  for (const seed of seeds) await expect(projectHeading(page, seed)).toHaveAttribute("aria-expanded", "true");
  await expect(row(page, "Late invoice")).toBeVisible();
});

test("a long group shows 5 rows and Show N more", async ({ page }) => {
  // TEST-TT-068-05 verifies REQ-TT-068-05.
  await page.goto("/");
  const list = page.locator(`[id="${await projectHeading(page, big).getAttribute("aria-controls")}"]`);
  await expect(list.getByRole("button", { name: /^Open / })).toHaveCount(5);
  await list.getByRole("button", { name: "Show 3 more" }).click();
  await expect(list.getByRole("button", { name: /^Open / })).toHaveCount(8);
  await list.getByRole("button", { name: "Show fewer" }).click();
  await expect(list.getByRole("button", { name: /^Open / })).toHaveCount(5);
  // A group of 6 is longer than 5 too.
  const smallList = page.locator(`[id="${await projectHeading(page, small).getAttribute("aria-controls")}"]`);
  await expect(smallList.getByRole("button", { name: "Show 1 more" })).toBeVisible();
});

test("by due date, a long list starts with Later and No due date folded", async ({ page }) => {
  // TEST-TT-068-05 verifies REQ-TT-068-05.
  await page.goto("/?group=due");
  await expect(heading(page, "Overdue")).toHaveAttribute("aria-expanded", "true");
  await expect(heading(page, "Today")).toHaveAttribute("aria-expanded", "true");
  await expect(heading(page, "This week")).toHaveAttribute("aria-expanded", "true");
  await expect(heading(page, "Later")).toHaveAttribute("aria-expanded", "false");
  await expect(heading(page, "No due date")).toHaveAttribute("aria-expanded", "false");
  await expect(row(page, "Late invoice")).toBeVisible();
  await expect(row(page, "Big later 1")).toBeHidden();
  // My own choice wins over the default, and is kept.
  await heading(page, "Later").click();
  await expect(row(page, "Big later 1")).toBeVisible();
  await page.reload();
  await expect(heading(page, "Later")).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "By project" }).click();
  await projectHeading(page, small).click();
  await projectHeading(page, third).click();
  await page.mouse.move(900, 10);
  await page.waitForTimeout(400); // the chevrons finish turning before the screenshot
  await evidence(page, "home-tasks-collapsed");
});

test("a strip tile opens the groups that hold its tasks", async ({ page }) => {
  // TEST-TT-068-06 verifies REQ-TT-068-06.
  await page.goto("/");
  await projectHeading(page, big).click();
  await expect(row(page, "Late invoice")).toBeHidden();
  await page.getByRole("region", { name: "Needs attention" }).getByRole("button", { name: /^Overdue: \d+$/ }).click();
  await expect(projectHeading(page, big)).toHaveAttribute("aria-expanded", "true");
  await expect(row(page, "Late invoice")).toBeVisible();
  await page.getByRole("region", { name: "Needs attention" }).getByRole("button", { name: /^Overdue: \d+$/ }).click();
  await expect(projectHeading(page, big)).toHaveAttribute("aria-expanded", "false"); // the stored fold is back
  await expect(row(page, "Late invoice")).toBeHidden();
});
