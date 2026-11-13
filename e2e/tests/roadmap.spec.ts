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

  test("zoom and board are kept in the URL; there is no window to pick (TT-073)", async ({ page }) => {
    // TEST-TT-010-23 verifies REQ-TT-010-22; REQ-TT-073-02: no Window select.
    await open(page);
    const timeline = page.getByTestId("timeline");
    await expect(timeline).toHaveAttribute("data-px-per-day", "6");
    await expect(page.getByRole("combobox", { name: "Window" })).toHaveCount(0);
    await page.getByRole("button", { name: "Weeks" }).click();
    await expect(page).toHaveURL(/zoom=week/);
    await expect(timeline).toHaveAttribute("data-px-per-day", "16");
    await page.getByRole("combobox", { name: "Board" }).selectOption({ label: "Ops" });
    await expect(page).toHaveURL(/board=ops/);
    await expect(page.getByRole("list", { name: "Tasks on the roadmap" }).getByRole("button")).toHaveCount(1);
    await page.reload();
    await expect(page.getByRole("button", { name: "Weeks" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("combobox", { name: "Board" })).toHaveValue("ops");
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
    await expect(page.getByRole("button", { name: /^Beta/ })).toHaveCount(1); // a year away: the range reaches it (TT-073)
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
    // The API right after a click: poll, the delete may still be on its way (TT-039, under load).
    const left = async () => ((await (await plan.seed.api.get(`/api/projects/${plan.seed.project.id}/milestones`)).json()) as { name: string }[]).map((m) => m.name);
    await expect.poll(left).toEqual(["v1", "v2"]);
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
      await expect(page.getByRole("button", { name: "Board: Board" })).toBeVisible();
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
    // the blocked task's bar has a red outline, the other one has none: look just left of the fill and
    // above the arrowhead, where only the outline is (the fill's colour would win on the edge itself)
    const edge = async (id: number) =>
      inkAt(page, box.x + ((await attr(id, "data-start")) - first) * ppd - 2, box.y + ((await row(id)) + 0.5) * 28 - 6, 1);
    expect(red(await edge(ids.bad))).toBeTruthy();
    expect(red(await edge(ids.ok))).toBeFalsy();
    await evidence(page, "roadmap-conflict");
  });
});

// --- dragging, unscheduled work and ideas --------------------------------------------------------

test.describe("moving the plan", () => {
  let moving: Seed;
  let ids: Record<string, number>;
  test.beforeAll(async () => {
    moving = await seedProject("roadmap drag");
    ids = {};
    ids.mover = await moving.task("Move me", "Todo", { start_date: isoIn(3), due_date: isoIn(7) });
    ids.edger = await moving.task("Stretch me", "Todo", { start_date: isoIn(3), due_date: isoIn(10) });
    ids.refused = await moving.task("Refuse me", "Todo", { start_date: isoIn(4), due_date: isoIn(8) });
    ids.pricing = await moving.task("Think about pricing", "Backlog", { priority: "urgent" });
    ids.chore = await moving.task("Tidy the repo", "Backlog", { priority: "low" });
    ids.started = await moving.task("Has a start", "Backlog", { priority: "medium", start_date: isoIn(5) });
    for (const [title, impact, effort] of [["Small win", 2, 1], ["Big and easy", 5, 1], ["Big and hard", 5, 4]] as const) {
      const made = await moving.api.post("/api/ideas", { data: { project_id: moving.project.id, title, impact, effort } });
      expect(made.ok()).toBeTruthy();
    }
    await moving.api.post("/api/ideas", { data: { project_id: moving.project.id, title: "Unscored" } });
    const gone = await (await moving.api.post("/api/ideas", { data: { project_id: moving.project.id, title: "Discarded", impact: 5, effort: 1 } })).json();
    await moving.api.patch(`/api/ideas/${gone.id}`, { data: { status: "discarded" } });
  });
  test.afterAll(async () => {
    await moving.cleanup();
  });

  const open = async (page: Page) => {
    await page.goto(`/p/${moving.project.slug}/roadmap`);
    await expect(page.getByTestId("timeline")).toHaveAttribute("data-bars", /^[1-9]/);
    await expect(page.getByRole("img", { name: "Roadmap timeline" })).toHaveAttribute("data-ready", "true");
  };
  const scale = async (page: Page) => {
    const timeline = page.getByTestId("timeline");
    return {
      box: (await timeline.boundingBox())!,
      ppd: Number(await timeline.getAttribute("data-px-per-day")),
      first: Number(await timeline.getAttribute("data-start-day")),
    };
  };
  const bar = async (page: Page, id: number) => {
    const rail = page.locator(`button[data-task-id="${id}"]`);
    const { box, ppd, first } = await scale(page);
    const x0 = box.x + (dayNumber((await rail.getAttribute("data-start"))!) - first) * ppd;
    const x1 = box.x + (dayNumber((await rail.getAttribute("data-end"))!) + 1 - first) * ppd;
    return { x0, x1, y: box.y + Number(await rail.getAttribute("data-row")) * 28 + 14, ppd };
  };
  const drag = async (page: Page, from: { x: number; y: number }, dx: number) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    const steps = 8;
    for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (dx * i) / steps, from.y);
    await page.mouse.up();
  };
  /** A native drag from a list item onto the timeline, in small steps so the browser starts it. */
  const dragOnto = async (page: Page, item: ReturnType<Page["locator"]>, to: { x: number; y: number }) => {
    const from = (await item.boundingBox())!;
    const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 8, start.y + 8, { steps: 4 });
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
  };
  const patches = (page: Page, id: number) => {
    const bodies: string[] = [];
    page.on("request", (r) => r.method() === "PATCH" && r.url().endsWith(`/api/tasks/${id}`) && bodies.push(r.postData() ?? ""));
    return bodies;
  };
  const stored = async (id: number) => (await (await moving.api.get(`/api/tasks/${id}`)).json()) as { start_date: string | null; due_date: string | null };

  test("dragging a bar moves both dates in one request, an end moves one", async ({ page }) => {
    // TEST-TT-010-19 verifies REQ-TT-010-18.
    await open(page);
    const moved = patches(page, ids.mover);
    const at = await bar(page, ids.mover);
    await drag(page, { x: (at.x0 + at.x1) / 2, y: at.y }, 3 * at.ppd + 1);
    await expect.poll(async () => (await stored(ids.mover)).due_date).toBe(isoIn(10));
    expect(await stored(ids.mover)).toMatchObject({ start_date: isoIn(6), due_date: isoIn(10) });
    expect(moved.map((b) => JSON.parse(b))).toEqual([{ start_date: isoIn(6), due_date: isoIn(10) }]);
    const history = (await (await moving.api.get(`/api/tasks/${ids.mover}/activity`)).json()) as { summary: string }[];
    expect(history.filter((h) => h.summary.startsWith("Set the start date"))).toHaveLength(1); // one history entry
    // the page shows the bar where it now is
    await expect(page.locator(`button[data-task-id="${ids.mover}"]`)).toHaveAttribute("data-end", isoIn(10));

    const stretched = patches(page, ids.edger);
    const edge = await bar(page, ids.edger);
    await drag(page, { x: edge.x1 - 2, y: edge.y }, 2 * edge.ppd);
    await expect.poll(async () => (await stored(ids.edger)).due_date).toBe(isoIn(12));
    expect((await stored(ids.edger)).start_date).toBe(isoIn(3));
    expect(stretched.map((b) => JSON.parse(b))).toEqual([{ due_date: isoIn(12) }]);

    await expect(page.locator(`button[data-task-id="${ids.edger}"]`)).toHaveAttribute("data-end", isoIn(12));
    const front = await bar(page, ids.edger);
    const started = patches(page, ids.edger);
    await drag(page, { x: front.x0 + 2, y: front.y }, -2 * front.ppd);
    await expect.poll(async () => (await stored(ids.edger)).start_date).toBe(isoIn(1));
    expect(started.map((b) => JSON.parse(b)).at(-1)).toEqual({ start_date: isoIn(1) });
    // a bar cannot be dragged past its other end: it stops at one day. Wait for the page to show the
    // new start first, as above for the end: on a busy machine the refetch lags (TT-039).
    await expect(page.locator(`button[data-task-id="${ids.edger}"]`)).toHaveAttribute("data-start", isoIn(1));
    const squeeze = await bar(page, ids.edger);
    await drag(page, { x: squeeze.x1 - 2, y: squeeze.y }, -40 * squeeze.ppd);
    await expect.poll(async () => (await stored(ids.edger)).due_date).toBe(isoIn(1));
    await evidence(page, "roadmap-after-drag");
  });

  test("a refused drag snaps the bar back and says why", async ({ page }) => {
    // TEST-TT-010-19 verifies REQ-TT-010-18 (the refusal).
    await open(page);
    await page.route(`**/api/tasks/${ids.refused}`, (route) =>
      route.request().method() === "PATCH"
        ? route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ detail: "the start date 2027-01-01 is after the due date 2026-12-31" }) })
        : route.continue(),
    );
    const at = await bar(page, ids.refused);
    await drag(page, { x: (at.x0 + at.x1) / 2, y: at.y }, 5 * at.ppd);
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("That change was not saved");
    await expect(alert).toContainText("is after the due date");
    await expect(page.locator(`button[data-task-id="${ids.refused}"]`)).toHaveAttribute("data-end", isoIn(8));
    expect(await stored(ids.refused)).toMatchObject({ start_date: isoIn(4), due_date: isoIn(8) });
    await evidence(page, "roadmap-refused-drag");
  });

  test("dropping an unscheduled task on the timeline sets its due date only", async ({ page }) => {
    // TEST-TT-010-20 verifies REQ-TT-010-19.
    await open(page);
    const list = page.getByRole("region", { name: "Unscheduled" });
    await expect(list.getByRole("listitem")).toHaveCount(3);
    await expect(list.getByRole("listitem")).toHaveText([/Think about pricing/, /Has a start/, /Tidy the repo/]); // urgent first
    await expect(list.getByRole("listitem").nth(1)).toContainText("from "); // a start without a due date is still unscheduled
    const sent = patches(page, ids.pricing);
    const { box, ppd, first } = await scale(page);
    const day = dayNumber(isoIn(15));
    await dragOnto(page, list.getByRole("listitem").filter({ hasText: "Think about pricing" }), { x: box.x + (day - first) * ppd + ppd / 2, y: box.y + 40 });
    await expect.poll(async () => (await stored(ids.pricing)).due_date).toBe(isoIn(15));
    expect(sent.map((b) => JSON.parse(b))).toEqual([{ due_date: isoIn(15) }]);
    expect((await stored(ids.pricing)).start_date).toBeNull();
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(page.locator(`button[data-task-id="${ids.pricing}"]`)).toHaveAttribute("data-end", isoIn(15));

    // a drop before the task's own start date is refused and the task stays unscheduled
    const early = dayNumber(isoIn(2));
    await dragOnto(page, list.getByRole("listitem").filter({ hasText: "Has a start" }), { x: box.x + (early - first) * ppd + ppd / 2, y: box.y + 40 });
    await expect(page.getByRole("alert")).toContainText("is after the due date");
    expect((await stored(ids.started)).due_date).toBeNull();
    await expect(list.getByRole("listitem")).toHaveCount(2);
  });

  test("the Unscheduled and Later panels list the right work, and Make tasks opens the promotion", async ({ page }) => {
    // TEST-TT-010-36 verifies REQ-TT-010-16 and REQ-TT-010-17.
    await open(page);
    const unscheduled = page.getByRole("region", { name: "Unscheduled" });
    await expect(unscheduled.getByRole("listitem")).toHaveText([/Has a start/, /Tidy the repo/]); // the pricing task was dropped onto the timeline

    const later = page.getByRole("region", { name: "Later" });
    await expect(later.getByRole("listitem")).toHaveText([/Big and easy/, /Big and hard/, /Small win/, /Unscored/]);
    await expect(later).not.toContainText("Discarded");
    await evidence(page, "roadmap-panels");
    await later.getByRole("button", { name: "Make tasks from Big and easy" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Make tasks from “Big and easy”" })).toBeVisible();
    await dialog.getByRole("button", { name: "Create task" }).click();
    await expect(dialog.getByText("Created 1 task")).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(unscheduled.getByRole("listitem").filter({ hasText: "Big and easy" })).toHaveCount(1); // the new task has no date
    await expect(later.getByRole("listitem").filter({ hasText: "Big and easy" })).toHaveCount(0); // and the idea has left the list
  });
});

// --- 500 tasks ----------------------------------------------------------------------------------

test("500 tasks stay responsive: the API answers fast and the page draws within two seconds", { tag: "@alone" }, async ({ page }) => {
  // TEST-TT-010-30 verifies REQ-TT-010-29 (the page side; the API side is a backend test too).
  test.setTimeout(180_000);
  const big = await seedProject("roadmap 500");
  try {
    const columns = Object.keys(big.columns);
    for (let batch = 0; batch < 25; batch++)
      await Promise.all(
        Array.from({ length: 20 }, (_, i) => {
          const n = batch * 20 + i;
          return big.task(`Task ${n}`, columns[n % 3], { start_date: isoIn((n % 40) - 10), due_date: isoIn((n % 40) + 3 + (n % 7)), tags: [n % 2 ? "odd" : "even"] });
        }),
      );
    const timed = await page.request.get(`/api/projects/${big.project.id}/roadmap`);
    expect(timed.ok()).toBeTruthy();
    expect(((await timed.json()) as { lanes: { rows: unknown[] }[] }).lanes[0].rows).toHaveLength(500);

    await page.goto(`/p/${big.project.slug}/b/${big.boardSlug}`);
    await expect(page.getByRole("link", { name: "Roadmap", exact: true })).toBeVisible();
    // Time the roadmap, not the board: wait until the 500 cards are drawn and the page is idle.
    await page.waitForFunction(() => document.body.textContent?.includes("Task 499"));
    await page.evaluate(() => new Promise((done) => requestIdleCallback(done, { timeout: 5000 })));
    const started = Date.now();
    await page.getByRole("link", { name: "Roadmap", exact: true }).click();
    // A plain DOM check, not role or test-id locators: while 500 cards are on the page, each
    // locator poll walks the whole page and, on a slow CI CPU, costs more than drawing it.
    await page.waitForFunction(
      () =>
        document.querySelector('[data-testid="timeline"][data-bars="500"]') !== null &&
        document.querySelector('[role="img"][aria-label="Roadmap timeline"][data-ready="true"]') !== null,
    );
    const seconds = (Date.now() - started) / 1000;
    console.log(`roadmap drawn after ${seconds}s`);
    expect(seconds, `rendered in ${seconds}s`).toBeLessThan(2);
    await expect(page.getByRole("list", { name: "Tasks on the roadmap" }).getByRole("button")).toHaveCount(500);
    await evidence(page, "roadmap-500-tasks");

    // dragging stays smooth: a drag of a bar among 500 redraws one rectangle per mouse move
    const bar = page.locator('button[data-row="40"]');
    const box = (await page.getByTestId("timeline").boundingBox())!;
    const ppd = Number(await page.getByTestId("timeline").getAttribute("data-px-per-day"));
    const first = Number(await page.getByTestId("timeline").getAttribute("data-start-day"));
    const x = box.x + (dayNumber((await bar.getAttribute("data-start"))!) - first) * ppd + 8;
    const y = box.y + 40 * 28 + 14;
    await page.mouse.move(x, y);
    await page.mouse.down();
    const t0 = Date.now();
    for (let i = 1; i <= 40; i++) await page.mouse.move(x + i * 2, y);
    const perMove = (Date.now() - t0) / 40;
    expect(perMove).toBeLessThan(33); // 30 frames per second, with the test's own overhead
    await page.mouse.up();
  } finally {
    await big.cleanup();
  }
});

test("a project opens in a browser without requestIdleCallback (Safari)", async ({ page }) => {
  // Safari has no requestIdleCallback; the roadmap preload must not crash the project page.
  await page.addInitScript(() => {
    // @ts-expect-error simulate Safari
    delete window.requestIdleCallback;
    // @ts-expect-error simulate Safari
    delete window.cancelIdleCallback;
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await seed.task("Visible in Safari", "Todo");
  await board(page);
  await expect(page.getByText("Visible in Safari", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
