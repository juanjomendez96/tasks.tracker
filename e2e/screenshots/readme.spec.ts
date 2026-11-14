import { mkdirSync } from "node:fs";
import path from "node:path";
import { type APIRequestContext, type Browser, type Page, expect, request, test } from "@playwright/test";
import { BASE, adminAccount, createPerson, retire, signIn, type Person } from "../auth";

// TT-074: the pictures of the README and the feature guides, in code-docs/assets. `make screenshots`
// seeds a demo project ("Meridian", invented people and work), shoots it in light and dark, on a
// desktop and on a phone, and deletes the project. It never opens a real project.

const OUT = path.resolve(import.meta.dirname, "../../code-docs/assets");
const DESKTOP = { width: 1440, height: 900 };

let admin: APIRequestContext;
let ana: Person;
let api: APIRequestContext;
let project: { id: number; slug: string };
let boardSlug = "";
let columns: Record<string, number> = {};
let taskIds: Record<string, number> = {};
let sessionId = 0;
const run = Math.random().toString(36).slice(2, 8); // Claude session ids are global

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

async function post<T = any>(url: string, data: unknown): Promise<T> {
  const res = await api.post(url, { data });
  expect(res.ok(), `${url}: ${await res.text()}`).toBeTruthy();
  return res.status() === 204 ? (undefined as T) : ((await res.json()) as T);
}

async function patch<T = any>(url: string, data: unknown): Promise<T> {
  const res = await api.patch(url, { data });
  expect(res.ok(), `${url}: ${await res.text()}`).toBeTruthy();
  return (await res.json()) as T;
}

async function task(title: string, column: string, extra: Record<string, unknown> = {}) {
  const made = await post<{ id: number }>("/api/tasks", { project_id: project.id, column_id: columns[column], title, ...extra });
  taskIds[title] = made.id;
  return made.id;
}

test.beforeAll(async () => {
  const { api: bootstrap, csrf } = await signIn(adminAccount());
  admin = await request.newContext({ baseURL: BASE, storageState: await bootstrap.storageState(), extraHTTPHeaders: { "X-CSRF-Token": csrf } });
  await bootstrap.dispose();
  // A readable name; a second run finds it taken (accounts are never deleted) and adds letters.
  ana = await createPerson(admin, "admin", "ana.demo").catch(() => createPerson(admin, "admin", `ana.demo${Math.random().toString(36).slice(2, 5)}`));
  api = ana.api;

  project = await post("/api/projects", { name: "Meridian", key: "MER", color: "#4f7cff", description: "Mobile app for field engineers", first_admin_username: ana.username });
  const boards = await (await api.get(`/api/projects/${project.id}/boards`)).json();
  boardSlug = boards[0].slug;
  const view = await (await api.get(`/api/projects/${project.id}/boards/${boardSlug}`)).json();
  columns = Object.fromEntries(view.columns.map((c: { name: string; id: number }) => [c.name, c.id]));

  const m1 = await post<{ id: number }>(`/api/projects/${project.id}/milestones`, { name: "Beta", target_date: day(21) });
  const m2 = await post<{ id: number }>(`/api/projects/${project.id}/milestones`, { name: "Launch", target_date: day(70) });

  const me = ana.id;
  await task("Draft the onboarding flow", "Backlog", { priority: "low", tags: ["design"], start_date: day(10), due_date: day(24), milestone_id: m1.id });
  await task("Offline mode for work orders", "Backlog", { priority: "high", tags: ["mobile", "sync"], start_date: day(14), due_date: day(40), milestone_id: m2.id });
  await task("Push notification settings", "Todo", { priority: "medium", tags: ["mobile"], assignee_id: me, start_date: day(2), due_date: day(9), milestone_id: m1.id });
  await task("Photo attachments on reports", "Todo", { priority: "medium", tags: ["mobile"], start_date: day(5), due_date: day(16), milestone_id: m1.id });
  await task("Fix crash when the GPS is off", "Todo", { priority: "urgent", tags: ["bug"], assignee_id: me, due_date: day(1) });
  const sync = await task("Sync engine v2", "In Progress", {
    priority: "high", tags: ["sync", "backend"], assignee_id: me, start_date: day(-6), due_date: day(6), milestone_id: m1.id,
    description: "Replace the polling loop with **delta sync**.\n\n### Acceptance\n\n- Only changed work orders travel over the network\n- A phone that was offline for a day catches up in under 10 seconds\n- Conflicts keep the engineer's latest edit",
  });
  await task("Dark mode for the map", "In Progress", { priority: "low", tags: ["design"], start_date: day(-3), due_date: day(4) });
  await task("Review the API rate limits", "Review", { priority: "medium", tags: ["backend"], assignee_id: me, due_date: day(-2) });
  await task("Set up the staging environment", "Done", { priority: "medium", tags: ["devops"], start_date: day(-20), due_date: day(-12) });
  await task("Choose the map provider", "Done", { priority: "medium", tags: ["mobile"], start_date: day(-25), due_date: day(-15) });
  await task("Login with a company account", "Done", { priority: "high", tags: ["mobile", "auth"], start_date: day(-22), due_date: day(-8) });
  const sub1 = await task("Write the delta format", "Done", { parent_id: sync, priority: "medium", tags: ["sync"] });
  await task("Handle conflicting edits", "In Progress", { parent_id: sync, priority: "high", tags: ["sync"], assignee_id: me });
  await task("Measure battery use", "Todo", { parent_id: sync, priority: "low", tags: ["sync"] });
  void sub1;

  const gps = taskIds["Fix crash when the GPS is off"];
  await post(`/api/tasks/${gps}/links`, { other_id: sync, kind: "blocked_by" });
  await post(`/api/tasks/${sync}/comments`, { body: "Spike done: the delta format is **3x smaller** than a full sync. Details in the doc.\n\n@" + ana.username + " can you review the conflict rules?" });
  await post(`/api/tasks/${sync}/comments`, { body: "Reviewed. One edge case: two engineers closing the same work order." });
  await patch(`/api/tasks/${sync}`, { pull_requests: ["https://github.com/meridian-app/field/pull/412"], output: "Delta sync behind a flag in `v2.3`." });

  // Ideas
  const idea = async (title: string, body: string, status: string, impact: number, effort: number) => {
    const made = await post<{ id: number }>("/api/ideas", { project_id: project.id, title, body, impact, effort });
    if (status !== "new") await patch(`/api/ideas/${made.id}`, { status });
    return made.id;
  };
  await idea("Voice notes on a work order", "Engineers often have dirty hands: let them *dictate* a note.", "new", 4, 3);
  await idea("QR code on every machine", "Scan to open the machine's history.", "new", 5, 2);
  await idea("Weekly summary e-mail for managers", "A digest of closed and overdue work orders.", "exploring", 3, 2);
  await idea("Smartwatch companion", "Glanceable list of today's jobs.", "exploring", 2, 5);
  await idea("Dark launch dashboards", "Watch adoption by region.", "discarded", 2, 4);
  const promoted = await idea("Share a report as a PDF", "A button on the report screen.", "new", 4, 2);
  await post(`/api/ideas/${promoted}/promote`, { board_id: view.board.id, column_id: columns["Backlog"], titles: ["Export a report as PDF"] }).catch(() => undefined);

  // Canvas
  const g1 = await post<{ id: number }>(`/api/projects/${project.id}/note-groups`, { title: "Research", color: "blue", x: 40, y: 40, width: 520, height: 330 }).catch(() => ({ id: 0 }));
  const note = (text: string, color: string, x: number, y: number, group_id?: number) =>
    post(`/api/projects/${project.id}/notes`, { text, color, x, y, width: 200, height: 130, ...(group_id ? { group_id } : {}) });
  await note("Engineers lose signal in basements", "yellow", 60, 90, g1.id || undefined);
  await note("Most reports are filed at the end of the shift", "yellow", 290, 90, g1.id || undefined);
  await note("Ask: what do they photograph?", "pink", 60, 240, g1.id || undefined);
  await note("Offline first, always", "green", 640, 70);
  await note("Pilot with the Madrid team in March", "blue", 640, 230);
  await note("Do we need an iPad layout?", "pink", 380, 430);

  // A Claude session working on the sync engine
  const session = await post<{ id: number }>("/api/sessions", {
    external_session_id: `demo-session-${run}`, project_id: project.id, title: "Sync engine v2", cwd: "/Users/ana/code/meridian", git_branch: "feat/sync-v2", model: "claude-opus", git_commit: "3f9c2ab",
  });
  sessionId = session.id;
  await post(`/api/sessions/${session.id}/tasks`, { task_id: sync }).catch(() => undefined);
  await post(`/api/sessions/${session.id}/notes`, { text: "Replaced the polling loop; the delta format passes its round-trip tests." }).catch(() => undefined);
  await post("/api/sessions", {
    external_session_id: `demo-agent-${run}`, project_id: project.id, title: "Conflict rules agent", cwd: "/Users/ana/code/meridian/.claude/worktrees/conflicts", git_branch: "feat/conflict-rules",
    parent_session_id: `demo-session-${run}`, agent_type: "general-purpose",
  }).catch(() => undefined);

  // A column rule, for the rules screenshot
  const rules = { output: { columns: [columns["Done"]], value: null } };
  await api.put(`/api/boards/${view.board.id}/rules`, { data: { rules } });
  // Some movement so Analytics has a story
  await api.post(`/api/tasks/${taskIds["Login with a company account"]}/move`, { data: { column_id: columns["Review"] } });
  await api.post(`/api/tasks/${taskIds["Login with a company account"]}/move`, { data: { column_id: columns["Done"] } }).catch(() => undefined);
});

test.afterAll(async () => {
  // Sessions outlive their project (an admin still lists them): end them so no demo stays open.
  for (const ref of [`demo-agent-${run}`, `demo-session-${run}`]) await api?.post(`/api/sessions/${ref}/end`, { data: {} }).catch(() => undefined);
  if (project) await api?.delete(`/api/projects/${project.id}`);
  if (ana) await retire(admin, ana);
  await admin?.dispose();
});

async function shoot(browser: Browser, name: string, go: (page: Page) => Promise<void>, opts: { dark?: boolean; phone?: boolean; clip?: boolean } = {}) {
  const context = await browser.newContext({
    storageState: ana.storageState,
    viewport: opts.phone ? { width: 390, height: 844 } : DESKTOP,
    deviceScaleFactor: opts.phone ? 2 : 1,
    isMobile: opts.phone,
    hasTouch: opts.phone,
    colorScheme: opts.dark ? "dark" : "light",
  });
  const page = await context.newPage();
  await page.goto("/");
  await go(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); // no focus ring in the picture
  await page.waitForTimeout(600); // let the animations settle
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, `${name}.png`), animations: "disabled" });
  await context.close();
}

const board = (page: Page) => page.goto(`/p/${project.slug}/b/${boardSlug}`).then(() => expect(page.getByText("Sync engine v2").first()).toBeVisible());

test("the board, light and dark", async ({ browser }) => {
  await shoot(browser, "board-light", board);
  await shoot(browser, "board-dark", board, { dark: true });
});

test("the task dialog", async ({ browser }) => {
  await shoot(browser, "task-dialog", async (page) => {
    await page.goto(`/p/${project.slug}/b/${boardSlug}?task=${taskIds["Sync engine v2"]}`);
    await expect(page.getByText("Acceptance")).toBeVisible();
  });
});

test("subtasks and a link", async ({ browser }) => {
  await shoot(browser, "subtasks", async (page) => {
    await page.goto(`/p/${project.slug}/b/${boardSlug}?task=${taskIds["Fix crash when the GPS is off"]}`);
    await expect(page.getByText("Sync engine v2").first()).toBeVisible();
  });
});

test("home", async ({ browser }) => {
  await shoot(browser, "home", async (page) => {
    await page.goto("/");
    await expect(page.getByText("Sync engine v2").first()).toBeVisible();
  });
});

test("ideas board", async ({ browser }) => {
  await shoot(browser, "ideas-board", async (page) => {
    await page.goto(`/p/${project.slug}/ideas?view=board`);
    await expect(page.getByText("QR code on every machine").first()).toBeVisible();
  });
});

test("roadmap", async ({ browser }) => {
  await shoot(browser, "roadmap", async (page) => {
    await page.goto(`/p/${project.slug}/roadmap`);
    await expect(page.getByText("Sync engine v2").first()).toBeVisible();
    await page.waitForTimeout(1200);
  });
});

test("analytics", async ({ browser }) => {
  await shoot(browser, "analytics", async (page) => {
    await page.goto(`/p/${project.slug}/analytics`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2500); // the charts load beside the tiles
  });
});

test("canvas", async ({ browser }) => {
  await shoot(browser, "canvas", async (page) => {
    await page.goto(`/p/${project.slug}/canvas`);
    await expect(page.getByText("Offline first, always").first()).toBeVisible();
  });
});

test("Claude sessions", async ({ browser }) => {
  await shoot(browser, "claude-sessions", async (page) => {
    await page.goto(`/sessions?project=${project.id}&session=${sessionId}`);
    await expect(page.getByText("Sync engine v2").first()).toBeVisible();
  });
});

test("search", async ({ browser }) => {
  await shoot(browser, "search", async (page) => {
    await page.goto(`/p/${project.slug}/b/${boardSlug}`);
    await expect(page.getByText("Sync engine v2").first()).toBeVisible();
    await page.keyboard.press("Control+k");
    await page.keyboard.type("sync");
    await expect(page.getByRole("option").first()).toBeVisible();
  });
});

test("column rules", async ({ browser }) => {
  await shoot(browser, "column-rules", async (page) => {
    await page.goto(`/p/${project.slug}/settings#rules`);
    await expect(page.getByText(/rule/i).first()).toBeVisible();
  });
});

test("the board on a phone", async ({ browser }) => {
  await shoot(browser, "phone-board", async (page) => {
    await page.goto(`/p/${project.slug}/b/${boardSlug}`);
    await expect(page.getByText("Fix crash when the GPS is off").first()).toBeVisible();
  }, { phone: true });
});
