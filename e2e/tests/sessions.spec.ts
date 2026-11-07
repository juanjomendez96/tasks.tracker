import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, runAccount, seedProject } from "../helpers";

// TT-025: Claude Code sessions recorded by the hook, shown on the Sessions page and on tasks.

const API = process.env.E2E_API_URL ?? "http://localhost:8000";
const HOOK = path.resolve(import.meta.dirname, "..", "..", "scripts", "claude_session_hook.py");
let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("sessions");
});

test.afterAll(async () => {
  await seed.cleanup();
});

/** Run the hook as Claude Code does: the event as JSON on stdin, the token in the environment. */
function hook(event: Record<string, unknown>, repo: string) {
  const done = spawnSync("python3", [HOOK], {
    input: JSON.stringify(event),
    env: { PATH: process.env.PATH, HOME: repo, CLAUDE_PROJECT_DIR: repo, TRACKER_API_URL: API, TRACKER_API_TOKEN: runAccount().token },
    encoding: "utf8",
    timeout: 10_000,
  });
  expect(done.status).toBe(0);
  return done.stdout;
}

function startSession() {
  const repo = mkdtempSync(path.join(tmpdir(), "tt-repo-"));
  writeFileSync(path.join(repo, ".tasks-tracker.json"), JSON.stringify({ project: seed.project.slug }));
  const id = randomUUID();
  const base = { session_id: id, cwd: repo, transcript_path: path.join(repo, `${id}.jsonl`) };
  const out = hook({ ...base, hook_event_name: "SessionStart", source: "startup", model: "claude-opus-5-5" }, repo);
  expect(JSON.parse(out).hookSpecificOutput.additionalContext).toContain(id);
  return { id, repo, end: () => hook({ ...base, hook_event_name: "SessionEnd", reason: "prompt_input_exit" }, repo) };
}

/** Claude creates a task through MCP with the same person's token: it is linked automatically. */
async function claudeCreatesTask(title: string) {
  const res = await seed.api.post(`${API}/mcp`, {
    headers: { Authorization: `Bearer ${runAccount().token}`, Accept: "application/json, text/event-stream" },
    data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "create_task", arguments: { project: seed.project.slug, title } } },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  expect(await res.text()).not.toContain('"isError":true');
}

const open = (page: Page, query = "") => page.goto(`/sessions${query}`);

test("the Sessions page shows the real id, the resume command, status and filters", async ({ page, context }) => {
  // TEST-TT-025-14 verifies REQ-TT-025-14.
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const s = startSession();
  await claudeCreatesTask("Linked by the session");
  await open(page, `?session=${s.id}`);
  const detail = page.getByRole("article");
  await expect(detail.getByText(s.id, { exact: true })).toBeVisible();
  await expect(detail.getByText(`claude --resume ${s.id}`)).toBeVisible();
  await expect(detail.getByTestId("session-status")).toHaveText("Open");
  await expect(detail).toContainText(seed.project.name);
  await expect(detail.getByRole("region", { name: "Created" })).toContainText("Linked by the session");
  await detail.getByRole("button", { name: "Copy the resume command" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`claude --resume ${s.id}`);
  // TEST-TT-033-04 verifies REQ-TT-033-04 (session id).
  await detail.getByRole("button", { name: "Copy the session id" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(s.id);
  await evidence(page, "sessions-detail");

  // Filters live in the URL.
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("ended");
  await expect(page).toHaveURL(/status=ended/);
  await expect(page.getByRole("button", { name: new RegExp(s.id.slice(0, 8)) })).toHaveCount(0);
  s.end();
  await page.reload();
  await expect(page.getByRole("button", { name: new RegExp(s.id.slice(0, 8)) })).toHaveCount(1);
  await page.getByRole("combobox", { name: "Project", exact: true }).selectOption({ label: seed.project.name });
  await expect(page).toHaveURL(/project=/);
  await page.getByRole("button", { name: new RegExp(s.id.slice(0, 8)) }).click();
  await expect(page.getByRole("article").getByTestId("session-status")).toHaveText("Ended");
});

test("a session that stopped without ending is marked not closed", async ({ page }) => {
  // TEST-TT-025-14 verifies REQ-TT-025-14 (not closed): the server's status is shown as it is.
  const s = startSession();
  await page.route(/\/api\/sessions(\/|\?|$)/, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const mark = (x: { external_session_id: string; status: string }) => (x.external_session_id === s.id ? { ...x, status: "not_closed" } : x);
    await route.fulfill({ response, json: Array.isArray(body) ? body.map(mark) : mark(body) });
  });
  await open(page, `?session=${s.id}`);
  await expect(page.getByRole("article").getByTestId("session-status")).toHaveText("Not closed");
});

test("a task lists the sessions that touched it, and each opens the session", async ({ page }) => {
  // TEST-TT-025-15 verifies REQ-TT-025-15.
  const s = startSession();
  await claudeCreatesTask("Touched by Claude");
  const plain = await seed.task("Nobody touched me", "Todo");
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await page.getByText("Touched by Claude", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  const list = dialog.getByRole("region", { name: "Claude sessions" });
  await expect(list).toContainText("created");
  await expect(list).toContainText("Open");
  await evidence(page, "task-dialog-sessions");
  await list.getByRole("link").first().click();
  await expect(page).toHaveURL(new RegExp(`/sessions\\?session=${s.id}`));
  await expect(page.getByRole("article").getByText(s.id, { exact: true })).toBeVisible();

  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${plain}`);
  await expect(page.getByRole("dialog").getByRole("region", { name: "Claude sessions" })).toHaveCount(0);
});

test("a background agent is listed under its session, with its worktree and branch", async ({ page }) => {
  // TEST-TT-027-07 verifies REQ-TT-027-07 (and REQ-TT-027-01/02 through the real hook).
  const s = startSession();
  const tree = mkdtempSync(path.join(tmpdir(), "tt-worktree-"));
  const git = (...args: string[]) =>
    spawnSync("git", ["-C", tree, "-c", "user.email=t@example.com", "-c", "user.name=T", ...args], { encoding: "utf8" });
  git("init", "-q", "-b", "fix/agent-work");
  git("commit", "-q", "--allow-empty", "-m", "x");
  const agent = `agent-${randomUUID().slice(0, 8)}`;
  const event = { session_id: s.id, transcript_path: path.join(s.repo, "t.jsonl"), agent_id: agent, agent_type: "general-purpose" };
  hook({ ...event, cwd: s.repo, hook_event_name: "SubagentStart" }, s.repo);
  hook({ ...event, cwd: tree, hook_event_name: "SubagentStop", agent_transcript_path: path.join(tree, "a.jsonl"), last_assistant_message: "done" }, s.repo);

  await open(page, `?session=${s.id}`);
  const parent = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: new RegExp(s.id.slice(0, 8)) }) });
  await parent.getByRole("button", { name: /^1 agent · 0 open/ }).click(); // ended agents start folded (TT-061)
  const nested = parent.getByRole("list", { name: "Agents" }).getByRole("button", { name: /general-purpose/ });
  await expect(nested).toContainText("fix/agent-work");
  await expect(nested).toContainText("Ended");
  const detail = page.getByRole("article");
  await expect(detail.getByRole("region", { name: "Agents" })).toContainText("general-purpose");
  await evidence(page, "session-agents");
  await nested.click();
  await expect(detail).toContainText("general-purpose");
  await expect(detail).toContainText(tree);
  await expect(detail).toContainText("fix/agent-work");
  await expect(detail.getByText("claude --resume")).toHaveCount(0); // an agent is not resumed on its own
  await detail.getByRole("button", { name: /Started by/ }).click();
  await expect(detail.getByText(s.id, { exact: true })).toBeVisible();
});
