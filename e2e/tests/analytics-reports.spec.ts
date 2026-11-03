import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-023: scheduled reports on the Reports tab, and a run opened as a printable page.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("analytics reports");
  for (const title of ["Ship login", "Ship export"]) {
    const id = await seed.task(title, "Backlog", { tags: ["web"] });
    await seed.api.post(`/api/tasks/${id}/move`, { data: { column_id: seed.columns["Done"] } });
  }
});

test.afterAll(async () => {
  await seed.cleanup();
});

const reportsTab = async (page: Page) => {
  await page.goto(`/p/${seed.project.slug}/analytics?tab=reports`);
  await expect(page.getByRole("tab", { name: "Reports" })).toHaveAttribute("aria-selected", "true");
};
const throughputOf = (page: Page) => page.getByRole("button", { name: /^Throughput/ }).locator("strong");

test("a project admin schedules a report, runs it and finds it in the list", async ({ page }) => {
  // TEST-TT-023-09 verifies REQ-TT-023-09.
  await reportsTab(page);
  await page.getByRole("button", { name: "New schedule" }).click();
  const form = page.getByRole("dialog", { name: "New report schedule" });
  await form.getByLabel("Name", { exact: true }).fill("Monday report");
  await form.getByLabel("Frequency").selectOption("weekly");
  await form.getByLabel("Weekday").selectOption("1");
  await form.getByLabel("Hour").selectOption("9");
  await form.getByLabel("Tab").selectOption("overview");
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect(form).toHaveCount(0);

  const schedule = page.getByRole("listitem").filter({ hasText: "Monday report" });
  await expect(schedule).toContainText("Mondays at 09:00");
  await schedule.getByRole("button", { name: "Run Monday report now" }).click();

  const runs = page.getByRole("table", { name: "Report runs" });
  const row = runs.getByRole("row").filter({ hasText: "Monday report" }).first();
  await expect(row).toContainText("ok");
  await row.getByText("10 CSV files").click();
  const csv = row.getByRole("link", { name: /throughput.*\.csv/ });
  await expect(csv).toHaveCount(1);
  const [download] = await Promise.all([page.waitForEvent("download"), csv.click()]);
  expect(download.suggestedFilename()).toMatch(/throughput/);
  await evidence(page, "reports-tab");

  await schedule.getByRole("button", { name: "Pause Monday report" }).click();
  await expect(schedule).toContainText("Paused");
  await schedule.getByRole("button", { name: "Resume Monday report" }).click();
  await expect(schedule).not.toContainText("Paused");
});

test("a run opens as a page of its stored numbers, ready to print", async ({ page }) => {
  // TEST-TT-023-10 verifies REQ-TT-023-10.
  const made = await (
    await seed.api.post(`/api/projects/${seed.project.id}/reports/schedules`, {
      data: { name: "Stored numbers", frequency: "weekly", weekday: 1, hour: 9, timezone: "UTC", tab: "overview" },
    })
  ).json();
  const run = await (await seed.api.post(`/api/projects/${seed.project.id}/reports/schedules/${made.id}/run`)).json();

  // More work is done after the run: the live page changes, the report does not.
  const id = await seed.task("Ship later", "Backlog");
  await seed.api.post(`/api/tasks/${id}/move`, { data: { column_id: seed.columns["Done"] } });
  await page.goto(`/p/${seed.project.slug}/analytics`);
  await expect(throughputOf(page)).toHaveText("3");

  await reportsTab(page);
  await page.getByRole("table", { name: "Report runs" }).getByRole("row").filter({ hasText: "Stored numbers" }).getByRole("link", { name: "Open report" }).click();
  await expect(page).toHaveURL(new RegExp(`/analytics/reports/${run.id}$`));
  await expect(page.getByRole("heading", { name: "Stored numbers" })).toBeVisible();
  await expect(throughputOf(page)).toHaveText("2");
  await expect(page.getByText("Loading charts…")).toHaveCount(0);
  await expect(page.locator("canvas").first()).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  await evidence(page, "report-page");

  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("print-header")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print / Save as PDF" })).toBeHidden();
});
