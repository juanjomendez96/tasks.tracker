import { readFileSync } from "node:fs";
import path from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { createPerson, retire } from "../auth";
import { type Seed, evidence, seedProject, sessionApi } from "../helpers";

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("roadmap");
});

test.afterAll(async () => {
  await seed.cleanup();
});

const board = (page: Page) => page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);

test("the Start property edits in place with one PATCH of only start_date", async ({ page }) => {
  // TEST-TT-010-03 verifies REQ-TT-010-03.
  const id = await seed.task("Plan the release", "Todo", { due_date: "2026-12-20" });
  await board(page);
  await page.getByText("Plan the release", { exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  const rail = dialog.getByRole("complementary");
  await expect(rail.getByText("Start", { exact: true })).toBeVisible();
  await expect(rail.getByText("Due", { exact: true })).toBeVisible();

  const patches: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().includes(`/api/tasks/${id}`) && patches.push(r.postData() ?? ""));
  await dialog.getByLabel("Start date", { exact: true }).fill("2026-12-05");
  await expect(rail.getByText("Dec 5, 2026")).toBeVisible();
  expect(patches).toEqual([JSON.stringify({ start_date: "2026-12-05" })]);
  await expect.poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).start_date).toBe("2026-12-05");
  await expect(dialog.getByText(/Set the start date to 2026-12-05/)).toBeVisible();
  await evidence(page, "task-dialog-start-date");

  await dialog.getByRole("button", { name: "Clear start date" }).click();
  await expect.poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).start_date).toBeNull();
  // a start after the due date is refused and shows the reason
  await dialog.getByLabel("Start date", { exact: true }).fill("2026-12-30");
  await expect(dialog.getByText(/start date 2026-12-30 is after the due date 2026-12-20/)).toBeVisible();
});

test("project admins pick a milestone in the dialog, everyone else only reads it", async ({ page, browser }) => {
  // TEST-TT-010-09 verifies REQ-TT-010-09.
  const made = await (await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name: "v0.3.0", target_date: "2026-12-24" } })).json();
  const id = await seed.task("Cut the release", "Todo");
  await board(page);
  await page.getByText("Cut the release", { exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  const picker = dialog.getByLabel("Milestone", { exact: true });
  await expect(picker).toBeVisible();

  const patches: string[] = [];
  page.on("request", (r) => r.method() === "PATCH" && r.url().includes(`/api/tasks/${id}`) && patches.push(r.postData() ?? ""));
  await picker.selectOption({ label: "v0.3.0 · Dec 24, 2026" });
  await expect(dialog.getByRole("complementary").locator("span.truncate", { hasText: "v0.3.0" })).toBeVisible();
  expect(patches).toEqual([JSON.stringify({ milestone_id: made.id })]);
  await expect.poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).milestone?.name).toBe("v0.3.0");
  await expect(dialog.getByText("Moved to milestone “v0.3.0”")).toBeVisible();
  await evidence(page, "task-dialog-milestone");

  const admin = await sessionApi();
  const editor = await createPerson(admin);
  try {
    await seed.api.post(`/api/projects/${seed.project.id}/members`, { data: { username: editor.username, role: "editor" } });
    const context = await browser.newContext({ storageState: editor.storageState, viewport: { width: 1440, height: 900 } });
    const theirs = await context.newPage();
    await theirs.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
    await theirs.getByText("Cut the release", { exact: true }).first().click();
    const rail = theirs.getByRole("dialog").getByRole("complementary");
    await expect(rail.getByText("v0.3.0 · Dec 24, 2026")).toBeVisible();
    await expect(theirs.getByRole("dialog").getByLabel("Milestone", { exact: true })).toHaveCount(0);
    await evidence(theirs, "task-dialog-milestone-read-only");
    await context.close();
  } finally {
    await retire(admin, editor);
    await admin.dispose();
  }
});

// --- the timeline -------------------------------------------------------------------------------

const DAY = 86_400_000;
const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const isoIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

type Plan = {
  seed: Seed;
  ids: Record<string, number>;
  ops: string;
  v1: number;
  v2: number;
};
let plan: Plan;

async function seedPlan(): Promise<Plan> {
  const seed = await seedProject("roadmap plan");
  const ops = (await (await seed.api.post(`/api/projects/${seed.project.id}/boards`, { data: { name: "Ops" } })).json()) as { slug: string };
  const opsView = (await (await seed.api.get(`/api/projects/${seed.project.id}/boards/${ops.slug}`)).json()) as { board: { id: number }; columns: { id: number; name: string }[] };
  const v1 = (await (await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name: "v1", target_date: isoIn(14) } })).json()) as { id: number };
  const v2 = (await (await seed.api.post(`/api/projects/${seed.project.id}/milestones`, { data: { name: "v2", target_date: isoIn(40) } })).json()) as { id: number };
  const ids: Record<string, number> = {};
  ids.design = await seed.task("Design the API", "In Progress", { start_date: isoIn(-10), due_date: isoIn(5), priority: "high", milestone_id: v1.id });
  ids.build = await seed.task("Build the screens", "Todo", { start_date: isoIn(2), due_date: isoIn(20), tags: ["web"], milestone_id: v1.id });
  ids.docs = await seed.task("Write the docs", "Done", { start_date: isoIn(-12), due_date: isoIn(-3), milestone_id: v1.id });
  ids.late = await seed.task("Fix the build", "Todo", { due_date: isoIn(-4) });
  ids.later = await seed.task("Polish", "Backlog", { start_date: isoIn(22), due_date: isoIn(35), milestone_id: v2.id });
  ids.undated = await seed.task("Think about pricing", "Backlog", { priority: "urgent" });
  const res = await seed.api.post("/api/tasks", {
    data: { project_id: seed.project.id, board_id: opsView.board.id, column_id: opsView.columns[1].id, title: "Deploy it", start_date: isoIn(8), due_date: isoIn(12) },
  });
  ids.deploy = (await res.json()).id;
  await seed.api.post(`/api/tasks/${ids.design}/links`, { data: { other_id: ids.build, kind: "blocks" } });
  await seed.api.post(`/api/tasks/${ids.build}/links`, { data: { other_id: ids.deploy, kind: "blocks" } });
  return { seed, ids, ops: ops.slug, v1: v1.id, v2: v2.id };
}

test.describe("the timeline", () => {
  test.beforeAll(async () => {
    plan = await seedPlan();
  });
  test.afterAll(async () => {
    await plan.seed.cleanup();
  });

  const open = async (page: Page, query = "") => {
    await page.goto(`/p/${plan.seed.project.slug}/roadmap${query}`);
    await expect(page.getByTestId("timeline")).toHaveAttribute("data-bars", /^[1-9]/);
    await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
  };
  /** A point on a bar, in page coordinates, worked out from the same scale the chart uses. */
  const onBar = async (page: Page, id: number, where: "middle" | "start" | "end" = "middle") => {
    const rail = page.locator(`button[data-task-id="${id}"]`);
    const box = (await page.getByTestId("timeline").boundingBox())!;
    const ppd = Number(await page.getByTestId("timeline").getAttribute("data-px-per-day"));
    const first = Number(await page.getByTestId("timeline").getAttribute("data-start-day"));
    const x0 = box.x + (dayNumber((await rail.getAttribute("data-start"))!) - first) * ppd;
    const x1 = box.x + (dayNumber((await rail.getAttribute("data-end"))!) + 1 - first) * ppd;
    const y = box.y + Number(await rail.getAttribute("data-row")) * 28 + 14;
    return { x: where === "start" ? x0 + 2 : where === "end" ? x1 - 2 : (x0 + x1) / 2, y, x0, x1 };
  };
  const task = async (id: number) => (await (await plan.seed.api.get(`/api/tasks/${id}`)).json()) as { start_date: string | null; due_date: string | null; title: string };

  test("lanes, bars, today line and milestone markers are on the page", async ({ page }) => {
    // TEST-TT-010-22 verifies REQ-TT-010-21 (and TEST-TT-010-11 for the page: one bar per dated task).
    await page.goto(`/p/${plan.seed.project.slug}`);
    await page.getByRole("link", { name: "Roadmap", exact: true }).click();
    await expect(page).toHaveURL(/\/roadmap/);
    await expect(page.getByRole("heading", { name: "Roadmap", level: 2 })).toBeVisible();
    const timeline = page.getByTestId("timeline");
    await expect(timeline).toHaveAttribute("data-bars", "6"); // the undated task has none
    const rail = page.getByRole("list", { name: "Tasks on the roadmap" });
    await expect(rail.getByText("Board", { exact: true })).toBeVisible();
    await expect(rail.getByText("Ops", { exact: true })).toBeVisible();
    await expect(rail.getByRole("button")).toHaveCount(6);
    await expect(rail.getByRole("button", { name: /Think about pricing/ })).toHaveCount(0);
    await expect(page.getByRole("img", { name: "Roadmap timeline" }).locator("canvas")).toBeVisible();

    // the today pill and the milestone chips sit on their days of the same scale as the canvas
    const box = (await timeline.boundingBox())!;
    const ppd = Number(await timeline.getAttribute("data-px-per-day"));
    const first = Number(await timeline.getAttribute("data-start-day"));
    const pill = (await page.getByTestId("today-pill").boundingBox())!;
    expect(pill.x + pill.width / 2).toBeCloseTo(box.x + (dayNumber(isoIn(0)) + 0.5 - first) * ppd, -1);
    const chip = page.getByRole("button", { name: /^v1,/ });
    await expect(chip).toContainText("1/3"); // one of its three tasks is done
    const chipBox = (await chip.boundingBox())!;
    expect(chipBox.x).toBeCloseTo(box.x + (dayNumber(isoIn(14)) + 0.5 - first) * ppd - 7, -1);
    await expect(page.getByRole("button", { name: /^v2,/ })).toContainText("0/1");
    await page.waitForTimeout(300);
    await evidence(page, "roadmap-overview");
  });

  test("zoom, board and window are kept in the URL", async ({ page }) => {
    // TEST-TT-010-23 verifies REQ-TT-010-22.
    await open(page);
    const timeline = page.getByTestId("timeline");
    await expect(timeline).toHaveAttribute("data-px-per-day", "6");
    await page.getByRole("button", { name: "Weeks" }).click();
    await expect(page).toHaveURL(/zoom=week/);
    await expect(timeline).toHaveAttribute("data-px-per-day", "16");
    await page.getByRole("combobox", { name: "Board" }).selectOption({ label: "Ops" });
    await expect(page).toHaveURL(/board=ops/);
    await page.getByRole("combobox", { name: "Window" }).selectOption("12");
    await expect(page).toHaveURL(/months=12/);
    await expect(page.getByRole("list", { name: "Tasks on the roadmap" }).getByRole("button")).toHaveCount(1);
    await page.reload();
    await expect(page.getByRole("button", { name: "Weeks" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("combobox", { name: "Board" })).toHaveValue("ops");
    await expect(page.getByRole("combobox", { name: "Window" })).toHaveValue("12");
    await expect(page.getByTestId("timeline")).toHaveAttribute("data-px-per-day", "16");
    await expect(page.getByRole("button", { name: /Deploy it/ })).toBeVisible();
    await page.getByRole("combobox", { name: "Board" }).selectOption("");
    await page.getByRole("combobox", { name: "Tag" }).selectOption("web");
    await expect(page).toHaveURL(/tag=web/);
    await expect(page.getByRole("list", { name: "Tasks on the roadmap" }).getByRole("button")).toHaveCount(1);
    await page.getByRole("button", { name: "Quarters" }).click();
    await expect(page.getByTestId("timeline")).toHaveAttribute("data-px-per-day", "2.4");
    await evidence(page, "roadmap-quarter-zoom");
  });

  test("a click on a bar opens the task, a click on a milestone highlights its tasks", async ({ page }) => {
    // TEST-TT-010-21 verifies REQ-TT-010-20.
    await open(page);
    const at = await onBar(page, plan.ids.design);
    await page.mouse.click(at.x, at.y);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Design the API", { exact: true }).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    const chip = page.getByRole("button", { name: /^v1,/ });
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(200);
    await evidence(page, "roadmap-milestone-highlight");
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "false");
  });

  test("the timeline is an ECharts canvas and no other timeline library is installed", async () => {
    // TEST-TT-010-31 verifies REQ-TT-010-30.
    const manifest = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../frontend/package.json"), "utf8")) as { dependencies: Record<string, string> };
    expect(manifest.dependencies.echarts).toBe("6.1.0");
    const others = Object.keys(manifest.dependencies).filter((d) => /gantt|timeline|vis-|frappe|dhtmlx|fullcalendar|bryntum/i.test(d));
    expect(others).toEqual([]);
  });

  test("the chart does not animate when the system asks for less motion", async ({ page }) => {
    // TEST-TT-010-29 verifies REQ-TT-010-28.
    await open(page);
    await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-animation", "on");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-animation", "off");
    await page.getByRole("button", { name: "Weeks" }).click();
    await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-animation", "off");
  });

  test("Tab reaches the bars in order and Enter opens the task", async ({ page }) => {
    // TEST-TT-010-34 verifies REQ-TT-010-33.
    await open(page);
    const rail = page.getByRole("list", { name: "Tasks on the roadmap" });
    await rail.getByRole("button").first().focus();
    const first = await page.evaluate(() => document.activeElement?.getAttribute("data-task-id"));
    await page.keyboard.press("Tab");
    const second = await page.evaluate(() => document.activeElement?.getAttribute("data-task-id"));
    expect(second).not.toBeNull();
    expect(second).not.toBe(first);
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    // Start and Due are native date fields: reachable and editable with the keyboard
    await dialog.getByLabel("Start date", { exact: true }).focus();
    await expect(dialog.getByLabel("Start date", { exact: true })).toBeFocused();
    await dialog.getByLabel("Due date", { exact: true }).focus();
    await expect(dialog.getByLabel("Due date", { exact: true })).toBeFocused();
  });

  test("the Milestones section creates, renames, re-dates and deletes milestones", async ({ page }) => {
    // TEST-TT-010-05 verifies REQ-TT-010-05 in the browser.
    await open(page);
    const section = page.getByRole("region", { name: "Milestones" });
    await section.getByLabel("New milestone").fill("Beta");
    await section.getByLabel("Target date", { exact: true }).fill(isoIn(400));
    await section.getByRole("button", { name: "Add milestone" }).click();
    await expect(section.getByRole("button", { name: /Name of Beta/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Beta/ })).toHaveCount(0); // a year away: outside the window
    await section.getByRole("button", { name: /Name of Beta/ }).click();
    await section.getByLabel("Name of Beta").fill("Beta 2");
    await section.getByLabel("Name of Beta").press("Enter");
    await expect(section.getByRole("button", { name: /Name of Beta 2/ })).toBeVisible();
    await section.getByLabel("Target date of Beta 2").fill(isoIn(30));
    await expect(page.getByRole("button", { name: /^Beta 2,/ })).toBeVisible();
    await evidence(page, "roadmap-milestones");
    await section.getByRole("button", { name: "Delete Beta 2" }).click();
    await page.getByRole("button", { name: "Delete milestone" }).click();
    await expect(section.getByRole("button", { name: /Name of Beta 2/ })).toHaveCount(0);
    const left = (await (await plan.seed.api.get(`/api/projects/${plan.seed.project.id}/milestones`)).json()) as { name: string }[];
    expect(left.map((m) => m.name)).toEqual(["v1", "v2"]);
  });

  test("a date change made elsewhere reaches every open roadmap", async ({ page, context }) => {
    // TEST-TT-010-27 verifies REQ-TT-010-26 in the browser.
    await open(page);
    const other = await context.newPage();
    await other.goto(`/p/${plan.seed.project.slug}/roadmap`);
    await expect(other.getByTestId("timeline")).toHaveAttribute("data-bars", "6");
    const target = isoIn(9);
    await plan.seed.api.patch(`/api/tasks/${plan.ids.build}`, { data: { due_date: target } });
    for (const view of [page, other])
      await expect(view.locator(`button[data-task-id="${plan.ids.build}"]`)).toHaveAttribute("data-end", target, { timeout: 4000 });
    await plan.seed.api.patch(`/api/tasks/${plan.ids.build}`, { data: { due_date: isoIn(20) } });
    await other.close();
  });

  test("project members who are not admins have no Roadmap tab", async ({ browser }) => {
    // TEST-TT-010-24 verifies REQ-TT-010-23 in the browser.
    const admin = await sessionApi();
    const editor = await createPerson(admin);
    try {
      await plan.seed.api.post(`/api/projects/${plan.seed.project.id}/members`, { data: { username: editor.username, role: "editor" } });
      const context = await browser.newContext({ storageState: editor.storageState, viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await page.goto(`/p/${plan.seed.project.slug}`);
      await expect(page.getByRole("navigation", { name: "Boards" }).getByRole("link", { name: "Board" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Roadmap", exact: true })).toHaveCount(0);
      await page.goto(`/p/${plan.seed.project.slug}/roadmap`);
      await expect(page.getByText("The roadmap is for project admins.")).toBeVisible();
      await evidence(page, "roadmap-refused");
      expect((await editor.api.get(`/api/projects/${plan.seed.project.id}/roadmap`)).status()).toBe(403);
      await context.close();
    } finally {
      await retire(admin, editor);
      await admin.dispose();
    }
  });
});

// --- dependencies and conflicts -----------------------------------------------------------------

test.describe("dependencies", () => {
  let links: Seed;
  let ids: Record<string, number>;
  test.beforeAll(async () => {
    links = await seedProject("roadmap links");
    ids = {};
    ids.fine = await links.task("Blocker that ends in time", "Todo", { start_date: isoIn(-2), due_date: isoIn(3) });
    ids.clash = await links.task("Blocker that ends too late", "Todo", { start_date: isoIn(-2), due_date: isoIn(9) });
    ids.ok = await links.task("Starts after its blocker", "Todo", { start_date: isoIn(6), due_date: isoIn(12) });
    ids.bad = await links.task("Starts before its blocker is done", "Todo", { start_date: isoIn(4), due_date: isoIn(14) });
    await links.api.post(`/api/tasks/${ids.fine}/links`, { data: { other_id: ids.ok, kind: "blocks" } });
    await links.api.post(`/api/tasks/${ids.clash}/links`, { data: { other_id: ids.bad, kind: "blocks" } });
    await links.api.post(`/api/tasks/${ids.fine}/links`, { data: { other_id: await links.task("Not on the plan", "Todo"), kind: "blocks" } });
  });
  test.afterAll(async () => {
    await links.cleanup();
  });

  /** The strongest non-background colour in a small box of the canvas (css pixels). */
  const inkAt = async (page: Page, x: number, y: number, size = 4) =>
    page.getByRole("img", { name: "Roadmap timeline" }).locator("canvas").evaluate(
      (canvas: HTMLCanvasElement, [px, py, s]) => {
        const rect = canvas.getBoundingClientRect();
        const k = canvas.width / rect.width;
        const ctx = canvas.getContext("2d")!;
        let best = { r: 255, g: 255, b: 255, spread: 0 };
        for (let dx = -s; dx <= s; dx++)
          for (let dy = -s; dy <= s; dy++) {
            const [r, g, b] = ctx.getImageData(Math.round((px - rect.left + dx) * k), Math.round((py - rect.top + dy) * k), 1, 1).data;
            const spread = Math.max(r, g, b) - Math.min(r, g, b) + (255 - Math.min(r, g, b));
            if (spread > best.spread) best = { r, g, b, spread };
          }
        return best;
      },
      [x, y, size] as [number, number, number],
    );
  const red = (c: { r: number; g: number; b: number }) => c.r > 170 && c.g < 120 && c.b < 120;

  test("arrows join blocking tasks that are both on the plan", async ({ page }) => {
    // TEST-TT-010-15 verifies REQ-TT-010-14.
    await page.goto(`/p/${links.project.slug}/roadmap`);
    const timeline = page.getByTestId("timeline");
    await expect(timeline).toHaveAttribute("data-bars", "4");
    await expect(timeline).toHaveAttribute("data-dependencies", "2"); // the link to the undated task has no arrow
    await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
    const list = page.getByRole("list", { name: "Dependencies" });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list).toContainText("blocks");
    await page.waitForTimeout(300);

    const box = (await timeline.boundingBox())!;
    const ppd = Number(await timeline.getAttribute("data-px-per-day"));
    const first = Number(await timeline.getAttribute("data-start-day"));
    const rowOf = async (id: number) => Number(await page.locator(`button[data-task-id="${id}"]`).getAttribute("data-row"));
    const endOf = async (id: number) => dayNumber((await page.locator(`button[data-task-id="${id}"]`).getAttribute("data-end"))!);
    // the first leg of an arrow leaves the end of the blocker and turns down at +8 px
    for (const [from, to] of [[ids.fine, ids.ok], [ids.clash, ids.bad]] as const) {
      const x = box.x + (((await endOf(from)) + 1 - first) * ppd) + 8;
      const y1 = box.y + ((await rowOf(from)) + 0.5) * 28;
      const y2 = box.y + ((await rowOf(to)) + 0.5) * 28;
      const found = await inkAt(page, x, y1 + (y2 - y1) / 4, 2);
      expect(Math.min(found.r, found.g, found.b)).toBeLessThan(150); // a dark line, not the pale grid
    }
    await evidence(page, "roadmap-dependencies");
  });

  test("a blocker due after the blocked task starts is a conflict on the arrow and on the task", async ({ page }) => {
    // TEST-TT-010-35 verifies REQ-TT-010-15.
    await page.goto(`/p/${links.project.slug}/roadmap`);
    const timeline = page.getByTestId("timeline");
    await expect(timeline).toHaveAttribute("data-conflicts", "1");
    await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
    await expect(page.getByRole("list", { name: "Dependencies" }).getByRole("listitem").filter({ hasText: "scheduling conflict" })).toHaveCount(1);
    await expect(page.locator(`button[data-task-id="${ids.bad}"]`)).toHaveAttribute("aria-label", /starts before a blocker is finished/);
    await expect(page.locator(`button[data-task-id="${ids.ok}"]`)).not.toHaveAttribute("aria-label", /starts before a blocker/);
    await page.waitForTimeout(300);

    const box = (await timeline.boundingBox())!;
    const ppd = Number(await timeline.getAttribute("data-px-per-day"));
    const first = Number(await timeline.getAttribute("data-start-day"));
    const row = async (id: number) => Number(await page.locator(`button[data-task-id="${id}"]`).getAttribute("data-row"));
    const attr = async (id: number, name: string) => dayNumber((await page.locator(`button[data-task-id="${id}"]`).getAttribute(name))!);
    // the arrow: red when it is the conflict, grey otherwise (dashes leave gaps, so look along the line)
    const along = async (from: number, to: number) => {
      const x = box.x + (((await attr(from, "data-end")) + 1 - first) * ppd) + 8;
      const y1 = box.y + ((await row(from)) + 0.5) * 28;
      const y2 = box.y + ((await row(to)) + 0.5) * 28;
      const found = [];
      for (const f of [0.15, 0.25, 0.35, 0.45]) found.push(await inkAt(page, x, y1 + (y2 - y1) * f, 1));
      return found;
    };
    expect((await along(ids.clash, ids.bad)).some(red)).toBeTruthy();
    expect((await along(ids.fine, ids.ok)).some(red)).toBeFalsy();
    // the blocked task's bar has a red outline, the other one has none
    const edge = async (id: number) =>
      inkAt(page, box.x + ((await attr(id, "data-start")) - first) * ppd, box.y + ((await row(id)) + 0.5) * 28, 1);
    expect(red(await edge(ids.bad))).toBeTruthy();
    expect(red(await edge(ids.ok))).toBeFalsy();
    await evidence(page, "roadmap-conflict");
  });
});
