import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-022: analytics lists download as CSV, and a tab prints as a readable page (Save as PDF).

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("analytics-export");
  for (const title of ["Ship login", "Ship export"]) {
    const id = await seed.task(title, "Backlog", { tags: ["web"] });
    await seed.api.post(`/api/tasks/${id}/move`, { data: { column_id: seed.columns["Done"] } });
  }
  await seed.task("=HYPERLINK(\"http://x\")", "In Progress");
  await seed.task("Write, the \"docs\"", "Backlog", { tags: ["docs"] });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const csvRows = (path: string) => {
  const text = readFileSync(path, "utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  return text.slice(1).split("\r\n").filter(Boolean);
};

test("the Export menu downloads each list as CSV, matching the numbers on the page", async ({ page }) => {
  // TEST-TT-022-06 verifies REQ-TT-022-06.
  await page.goto(`/p/${seed.project.slug}/analytics`);
  const wip = Number(await page.getByRole("button", { name: /^Work in progress/ }).locator("strong").textContent());
  const summary = page.locator("summary", { hasText: "Export" });
  await summary.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "Export" });
  await expect(menu.getByRole("menuitem", { name: /Download CSV: Open tasks/ })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Print / Save as PDF" })).toBeVisible();
  await evidence(page, "analytics-export-menu");

  const [file] = await Promise.all([
    page.waitForEvent("download"),
    menu.getByRole("menuitem", { name: /Download CSV: Open tasks/ }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/-analytics-wip-30d-\d{4}-\d{2}-\d{2}\.csv$/);
  const rows = csvRows((await file.path())!);
  expect(rows[0]).toBe("key,title,board,column,priority,tags,due_date,when,days");
  expect(rows.length - 1).toBe(wip);
  expect(rows.some((r) => r.includes(`"'=HYPERLINK(""http://x"")"`))).toBe(true); // never a formula

  // The list that is open below the tiles has its own download, with the same rows.
  await expect(menu).toBeHidden(); // picking an entry closes the menu
  await page.getByRole("button", { name: /^Throughput/ }).click();
  const list = page.getByRole("region", { name: "Tasks behind this number" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  const [done] = await Promise.all([page.waitForEvent("download"), list.getByRole("link", { name: "Download CSV" }).click()]);
  expect(csvRows((await done.path())!).length - 1).toBe(2);

  // The print entry opens the browser's print dialog.
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => void ((window as unknown as { printed: number }).printed += 1);
  });
  await summary.click();
  await menu.getByRole("menuitem", { name: "Print / Save as PDF" }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
});

test("a printed tab shows what it is and hides the app around it", async ({ page }) => {
  // TEST-TT-022-07 verifies REQ-TT-022-07.
  await page.goto(`/p/${seed.project.slug}/analytics?period=90&tag=web`);
  await expect(page.getByRole("button", { name: /^Throughput/ })).toBeVisible();
  await expect(page.getByRole("img", { name: "Throughput per week" })).toHaveAttribute("data-ready", "true");
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint"))); // what the print dialog fires
  await expect(page.getByRole("complementary", { name: "Sidebar" })).toBeHidden();
  await expect(page.getByRole("group", { name: "Period" })).toBeHidden();
  await expect(page.locator("summary", { hasText: "Export" })).toBeHidden();
  const header = page.getByTestId("print-header");
  await expect(header).toBeVisible();
  await expect(header).toContainText(seed.project.name);
  await expect(header).toContainText("Analytics");
  await expect(header).toContainText("last 90 days");
  await expect(header).toContainText("tag web");
  await expect(header).toContainText(new Date().getFullYear().toString());
  await expect(page.getByRole("img", { name: "Throughput per week" })).toHaveAttribute("data-animation", "off");
  await evidence(page, "analytics-print");
});

test("each tab's Export menu lists that tab's lists, with their parameters", async ({ page }) => {
  // TEST-TT-022-06 verifies REQ-TT-022-06 on the Dates tab (TT-017), and that a list's extra
  // parameters (days, bucket, group) reach the CSV.
  await page.goto(`/p/${seed.project.slug}/analytics?tab=dates`);
  await page.locator("summary", { hasText: "Export" }).click();
  const menu = page.getByRole("menu", { name: "Export" });
  const soon = menu.getByRole("menuitem", { name: /Download CSV: Due in the next 7 days/ });
  await expect(soon).toBeVisible();
  expect(new URL((await soon.getAttribute("href"))!, page.url()).searchParams.get("days")).toBe("7");
  await expect(menu.getByRole("menuitem", { name: /Download CSV: Finished late/ })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: /Download CSV: Open tasks$/ })).toHaveCount(0);
  const [download] = await Promise.all([page.waitForEvent("download"), soon.click()]);
  expect(download.suggestedFilename()).toMatch(/due_soon/);
  await page.keyboard.press("Escape");

  await page.locator("summary", { hasText: "Export" }).click();
  const late31 = menu.getByRole("menuitem", { name: /Download CSV: Overdue 31\+ days/ });
  expect(new URL((await late31.getAttribute("href"))!, page.url()).searchParams.get("bucket")).toBe("31+");
});

test("the Flow tab's Export menu lists its lists, with the picked review column", async ({ page }) => {
  // TEST-TT-022-06 verifies REQ-TT-022-06 on the Flow tab (TT-018).
  const review = seed.columns["In Progress"];
  await page.goto(`/p/${seed.project.slug}/analytics?tab=flow&review=${review}`);
  await page.locator("summary", { hasText: "Export" }).click();
  const menu = page.getByRole("menu", { name: "Export" });
  const reviewed = menu.getByRole("menuitem", { name: /Download CSV: Reviewed/ });
  expect(new URL((await reviewed.getAttribute("href"))!, page.url()).searchParams.get("review")).toBe(String(review));
  const old = menu.getByRole("menuitem", { name: /Download CSV: Open tasks 31–90 days old/ });
  expect(new URL((await old.getAttribute("href"))!, page.url()).searchParams.get("bucket")).toBe("31-90");
  await expect(menu.getByRole("menuitem", { name: /Download CSV: Moves back/ })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), reviewed.click()]);
  expect(download.suggestedFilename()).toMatch(/reviewed/);
});

test("the Blockers tab's Export menu lists its lists", async ({ page }) => {
  // TEST-TT-022-06 verifies REQ-TT-022-06 on the Blockers tab (TT-019).
  await page.goto(`/p/${seed.project.slug}/analytics?tab=blockers`);
  await page.locator("summary", { hasText: "Export" }).click();
  const menu = page.getByRole("menu", { name: "Export" });
  await expect(menu.getByRole("menuitem", { name: /Download CSV: Finished tasks that were blocked/ })).toBeVisible();
  const top = menu.getByRole("menuitem", { name: /Download CSV: Open tasks that block others/ });
  const [download] = await Promise.all([page.waitForEvent("download"), top.click()]);
  expect(download.suggestedFilename()).toMatch(/top_blockers/);
});

test("the Overview's Export menu lists the subtask progress lists", async ({ page }) => {
  // TEST-TT-022-06 verifies REQ-TT-022-06 for the lists TT-020 added.
  await page.goto(`/p/${seed.project.slug}/analytics`);
  await page.locator("summary", { hasText: "Export" }).click();
  const menu = page.getByRole("menu", { name: "Export" });
  for (const label of ["Tasks in progress", "Tasks with subtasks", "Parents with every subtask done"]) {
    await expect(menu.getByRole("menuitem", { name: new RegExp(`Download CSV: ${label}`) })).toBeVisible();
  }
  const ready = menu.getByRole("menuitem", { name: /Download CSV: Ready to close/ });
  const [download] = await Promise.all([page.waitForEvent("download"), ready.click()]);
  expect(download.suggestedFilename()).toMatch(/ready_to_close/);
});

test("the Dates tab's forecast exports carry the chosen forecast target", async ({ page }) => {
  // TEST-TT-022-06 verifies REQ-TT-022-06 for the forecast lists (TT-021).
  await page.goto(`/p/${seed.project.slug}/analytics?tab=dates&forecast=open`);
  await page.locator("summary", { hasText: "Export" }).click();
  const menu = page.getByRole("menu", { name: "Export" });
  const left = menu.getByRole("menuitem", { name: /Download CSV: Forecast: open tasks left/ });
  expect(new URL((await left.getAttribute("href"))!, page.url()).searchParams.get("target")).toBe("open");
  const [download] = await Promise.all([page.waitForEvent("download"), left.click()]);
  expect(download.suggestedFilename()).toMatch(/forecast_remaining/);
});
