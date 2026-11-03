import { type Page, expect, test } from "@playwright/test";
import { createPerson, retire } from "../auth";
import { type Seed, evidence, seedProject, sessionApi } from "../helpers";

type Kpis = {
  throughput: { total: number };
  lead_time: { median_days: number | null };
  wip: { total: number };
  blocked: { count: number };
  overdue: { count: number };
  ideas_funnel: { tasks_from_ideas: number };
};

let seed: Seed;
const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

test.beforeAll(async () => {
  seed = await seedProject("analytics");
  for (const title of ["Ship login", "Ship export", "Ship search"]) {
    const id = await seed.task(title, "Backlog", { tags: ["web"] });
    await seed.api.post(`/api/tasks/${id}/move`, { data: { column_id: seed.columns["Done"] } });
  }
  await seed.task("Fix the build", "In Progress", { due_date: yesterday });
  await seed.task("Write the docs", "Backlog", { tags: ["docs"] });
  const blocker = await seed.task("Unblock me", "Todo");
  const blocked = await seed.task("Waiting on a task", "Backlog");
  await seed.api.post(`/api/tasks/${blocker}/links`, { data: { other_id: blocked, kind: "blocks" } });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const timeZone = (page: Page) => page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
const tile = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
const apiKpis = async (page: Page, query = "period=30") =>
  (await (await seed.api.get(`/api/projects/${seed.project.id}/analytics?${query}&tz=${await timeZone(page)}`)).json()) as Kpis;

test("the tiles show what the API says and the filters live in the URL", async ({ page }) => {
  // TEST-TT-009-10 verifies REQ-TT-009-10, TEST-TT-009-12 REQ-TT-009-12 and TEST-TT-009-18 REQ-TT-009-18.
  await page.goto(`/p/${seed.project.slug}`);
  await page.getByRole("link", { name: "Analytics", exact: true }).click();
  await expect(page).toHaveURL(/\/analytics/);
  await expect(page.getByRole("heading", { name: "Analytics", level: 2 })).toBeVisible();

  const kpis = await apiKpis(page);
  expect(kpis.throughput.total).toBe(3);
  await expect(tile(page, "Throughput").locator("strong")).toHaveText("3");
  await expect(tile(page, "Work in progress").locator("strong")).toHaveText(String(kpis.wip.total));
  await expect(tile(page, "Blocked").locator("strong")).toHaveText(String(kpis.blocked.count));
  await expect(tile(page, "Overdue").locator("strong")).toHaveText(String(kpis.overdue.count));
  await expect(tile(page, "Ideas").locator("strong")).toHaveText(String(kpis.ideas_funnel.tasks_from_ideas));
  expect(kpis.blocked.count).toBe(1);
  expect(kpis.overdue.count).toBe(1);
  await evidence(page, "analytics-tiles");

  // a tag narrows the numbers, writes the URL, and survives a reload
  await page.getByRole("combobox", { name: "Tag" }).selectOption("web");
  await expect(page).toHaveURL(/tag=web/);
  const web = await apiKpis(page, "period=30&tag=web");
  await expect(tile(page, "Work in progress").locator("strong")).toHaveText(String(web.wip.total));
  expect(web.wip.total).toBeLessThan(kpis.wip.total);
  await page.getByRole("button", { name: "7 days" }).click();
  await expect(page).toHaveURL(/period=7/);
  await expect(page.getByRole("button", { name: "7 days" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page).toHaveURL(/tag=web/);
  await expect(page.getByRole("combobox", { name: "Tag" })).toHaveValue("web");
  await expect(tile(page, "Throughput").locator("strong")).toHaveText("3");
  await page.getByRole("combobox", { name: "Board" }).selectOption({ index: 1 });
  await expect(page).toHaveURL(/board=/);
});

test("only project admins see the KPI tabs; other members get only the People tab", async ({ browser }) => {
  // TEST-TT-009-12 verifies REQ-TT-009-12 in the browser, as changed by TT-024 (P1): members who are not
  // project admins open Analytics but see only the People tab, and the KPI endpoints refuse them.
  const admin = await sessionApi();
  const editor = await createPerson(admin);
  try {
    const added = await seed.api.post(`/api/projects/${seed.project.id}/members`, {
      data: { username: editor.username, role: "editor" },
    });
    expect(added.ok()).toBeTruthy();
    const context = await browser.newContext({ storageState: editor.storageState, viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(`/p/${seed.project.slug}`);
    await expect(page.getByRole("navigation", { name: "Boards" }).getByRole("link", { name: "Board" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Analytics", exact: true })).toBeVisible();
    await page.goto(`/p/${seed.project.slug}/analytics`);
    await expect(page.getByRole("tab")).toHaveCount(1);
    await expect(page.getByRole("tab", { name: "People" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Overview" })).toHaveCount(0);
    const direct = await editor.api.get(`/api/projects/${seed.project.id}/analytics`);
    expect(direct.status()).toBe(403);
    await context.close();
  } finally {
    await retire(admin, editor);
    await admin.dispose();
  }
});

test("a number opens the list of tasks behind it and a task opens its dialog", async ({ page }) => {
  // TEST-TT-009-11 verifies REQ-TT-009-11.
  await page.goto(`/p/${seed.project.slug}/analytics`);
  await tile(page, "Throughput").click();
  const list = page.getByRole("region", { name: "Tasks behind this number" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(list).toContainText("Ship login");
  await expect(list).toContainText("Done");
  await expect(list).toHaveCSS("opacity", "1"); // after its fade-in
  await evidence(page, "analytics-drill-down");
  await list.getByRole("button", { name: /Ship export/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Ship export")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await tile(page, "Overdue").click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("Fix the build");
});

test("charts are drawn, and do not animate when the system asks for less motion", async ({ page }) => {
  // TEST-TT-009-15 verifies REQ-TT-009-15.
  const charts = ["Throughput per week", "Created and completed per week", "Work in progress by column", "Claude's share of the activity", "Claude's activity per week", "Ideas funnel"];
  await page.goto(`/p/${seed.project.slug}/analytics`);
  for (const name of charts) {
    const chart = page.getByRole("img", { name });
    await expect(chart).toBeVisible();
    await expect(chart.locator("canvas")).toBeVisible();
    await expect(chart).toHaveAttribute("data-animation", "on");
  }
  await expect(page.getByRole("img", { name: charts[0] })).toHaveAttribute("data-ready", "true");
  await page.setViewportSize({ width: 1440, height: 1500 }); // the whole page in one picture
  await expect(page.getByRole("img", { name: charts[5] })).toHaveAttribute("data-ready", "true");
  await page.waitForTimeout(400);
  await evidence(page, "analytics-charts");
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  for (const name of charts) await expect(page.getByRole("img", { name })).toHaveAttribute("data-animation", "off");
});

test("clicking a bar lists the tasks of that week", async ({ page }) => {
  // TEST-TT-009-11 verifies REQ-TT-009-11 for a chart point.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/p/${seed.project.slug}/analytics`);
  const chart = page.getByRole("img", { name: "Throughput per week" });
  await expect(chart).toHaveAttribute("data-ready", "true");
  await chart.scrollIntoViewIfNeeded(); // the board table (TT-020) can push the charts below the fold
  const box = (await chart.boundingBox())!;
  // the current week is the last of five slots in the plot (left margin 40, right 16, bottom 28)
  await page.mouse.click(box.x + 40 + (box.width - 56) * 0.9, box.y + box.height - 28 - 12);
  const list = page.getByRole("region", { name: "Tasks behind this number" });
  await expect(list.getByRole("listitem")).toHaveCount(3);
});

test("the tiles come up within a second on 1,000 tasks and 10,000 activity rows", async ({ page }) => {
  // TEST-TT-009-16 verifies REQ-TT-009-16 in the browser; TEST-TT-017-14, TEST-TT-018-11 and
  // TEST-TT-024-10 extend it to the Dates, Flow and People tabs; TEST-TT-020-07 to 10 boards and the
  // board table.
  test.setTimeout(240_000);
  const big = await seedProject("analytics big");
  try {
    const todo = big.columns["Todo"];
    const done = big.columns["Done"];
    const ids: number[] = [];
    const run = async <T>(items: T[], work: (item: T) => Promise<void>) => {
      let next = 0;
      await Promise.all(
        Array.from({ length: 24 }, async () => {
          while (next < items.length) await work(items[next++]);
        }),
      );
    };
    await run(Array.from({ length: 1000 }, (_, n) => n), async (n) => {
      const res = await big.api.post("/api/tasks", { data: { project_id: big.project.id, column_id: todo, title: `Task ${n}` } });
      ids.push((await res.json()).id);
    });
    const moves = ids.flatMap((id) => Array.from({ length: 9 }, (_, n) => ({ id, column_id: n % 2 === 0 ? done : todo })));
    const byTask = new Map<number, typeof moves>();
    for (const m of moves) byTask.set(m.id, [...(byTask.get(m.id) ?? []), m]);
    await run([...byTask.values()], async (list) => {
      for (const m of list) await big.api.post(`/api/tasks/${m.id}/move`, { data: { column_id: m.column_id } });
    });

    // TEST-TT-020-07: ten boards, so the board table has ten rows to build.
    for (let n = 2; n <= 10; n++) await big.api.post(`/api/projects/${big.project.id}/boards`, { data: { name: `Board ${n}` } });

    // The server alone, so a slow run shows whether the API or the page is to blame.
    const apiStarted = Date.now();
    expect((await big.api.get(`/api/projects/${big.project.id}/analytics?days=30`)).ok()).toBe(true);
    console.log(`analytics API after ${Date.now() - apiStarted} ms`);

    // Warm up: on CI the Vite dev server compiles the page's modules on their first visit,
    // which is not what a user of a running app waits for. Time the second visit.
    await page.goto(`/p/${big.project.slug}/analytics`);
    await expect(tile(page, "Throughput").locator("strong")).toHaveText(/^[1-9]\d*$/);
    await page.goto(`/p/${big.project.slug}`);
    await expect(page.getByRole("link", { name: "Analytics", exact: true })).toBeVisible();
    // Time the analytics page, not the board: wait until the 1,000 cards are drawn and the page is idle.
    await page.waitForFunction(() => document.body.textContent?.includes("Task 999"));
    await page.evaluate(() => new Promise((done) => requestIdleCallback(done, { timeout: 5000 })));
    const started = Date.now();
    await page.getByRole("link", { name: "Analytics", exact: true }).click();
    // A plain DOM check, not a role locator: while the 1,000 cards are still on the page, each
    // role-locator poll walks the whole accessibility tree and, on a slow CI CPU, takes more
    // time than the page itself.
    await page.waitForFunction(() =>
      [...document.querySelectorAll("button > strong")].some(
        (s) => s.previousElementSibling?.textContent === "Throughput" && /^[1-9]\d*$/.test(s.textContent ?? ""),
      ),
    );
    const took = Date.now() - started;
    console.log(`analytics tiles after ${took} ms`);
    expect(took).toBeLessThan(1000);
    // TEST-TT-020-07 verifies REQ-TT-020-07: the board table of ten boards within the same second.
    await page.waitForFunction(() => document.querySelectorAll('table[aria-label="Boards"] tbody tr').length === 10);
    const tableTook = Date.now() - started;
    console.log(`analytics board table after ${tableTook} ms`);
    expect(tableTook).toBeLessThan(1000);
    await evidence(page, "analytics-big-project");

    // TEST-TT-017-14 verifies REQ-TT-017-14: the Dates tab within a second too.
    const datesStarted = Date.now();
    await page.getByRole("tab", { name: "Dates" }).click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll("button > strong")].some(
        (s) => s.previousElementSibling?.textContent === "No due date" && /^\d+$/.test(s.textContent ?? ""),
      ),
    );
    const datesTook = Date.now() - datesStarted;
    console.log(`analytics dates tab after ${datesTook} ms`);
    expect(datesTook).toBeLessThan(1000);
    // TEST-TT-021-10 verifies REQ-TT-021-10 in the browser: the Forecast card answers within a second too.
    await page.waitForFunction(() => /open tasks? left/.test(document.querySelector("#forecast-title")?.closest("section")?.textContent ?? ""));
    const forecastTook = Date.now() - datesStarted;
    console.log(`analytics forecast card after ${forecastTook} ms`);
    expect(forecastTook).toBeLessThan(1000);

    // TEST-TT-018-11 verifies REQ-TT-018-11: the flow numbers within a second, server and page.
    const flowApi = Date.now();
    expect((await big.api.get(`/api/projects/${big.project.id}/analytics/flow`)).ok()).toBe(true);
    const flowApiTook = Date.now() - flowApi;
    console.log(`analytics flow API after ${flowApiTook} ms`);
    expect(flowApiTook).toBeLessThan(1000);
    const flowStarted = Date.now();
    await page.getByRole("tab", { name: "Flow" }).click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll("button > strong")].some(
        (s) => s.previousElementSibling?.textContent === "Rework rate" && /\d/.test(s.textContent ?? ""),
      ),
    );
    const flowTook = Date.now() - flowStarted;
    console.log(`analytics flow tab after ${flowTook} ms`);
    expect(flowTook).toBeLessThan(1000);
    // TEST-TT-019-08 verifies REQ-TT-019-08: the Blockers tab within a second, with links to replay.
    await run(Array.from({ length: 100 }, (_, n) => n), async (n) => {
      await big.api.post(`/api/tasks/${ids[n]}/links`, { data: { other_id: ids[n + 100], kind: "blocks" } });
    });
    const blockersApi = Date.now();
    expect((await big.api.get(`/api/projects/${big.project.id}/analytics/blockers`)).ok()).toBe(true);
    const blockersApiTook = Date.now() - blockersApi;
    console.log(`analytics blockers API after ${blockersApiTook} ms`);
    expect(blockersApiTook).toBeLessThan(1000);
    const blockersStarted = Date.now();
    await page.getByRole("tab", { name: "Blockers" }).click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll("button > strong")].some(
        (s) => s.previousElementSibling?.textContent === "Blocking now" && /^\d+$/.test(s.textContent ?? ""),
      ),
    );
    const blockersTook = Date.now() - blockersStarted;
    console.log(`analytics blockers tab after ${blockersTook} ms`);
    expect(blockersTook).toBeLessThan(1000);

    // TEST-TT-024-10 verifies REQ-TT-024-10: the People tab within a second, server and page.
    const peopleApi = Date.now();
    expect((await big.api.get(`/api/projects/${big.project.id}/analytics/people`)).ok()).toBe(true);
    const peopleApiTook = Date.now() - peopleApi;
    console.log(`analytics people API after ${peopleApiTook} ms`);
    expect(peopleApiTook).toBeLessThan(1000);
    const peopleStarted = Date.now();
    await page.getByRole("tab", { name: "People" }).click();
    await page.waitForFunction(() => document.querySelector('table[aria-label="People"] tbody tr') !== null);
    const peopleTook = Date.now() - peopleStarted;
    console.log(`analytics people tab after ${peopleTook} ms`);
    expect(peopleTook).toBeLessThan(1000);
  } finally {
    await big.cleanup();
  }
});
