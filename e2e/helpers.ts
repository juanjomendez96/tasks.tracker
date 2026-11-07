import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { type APIRequestContext, type Page, expect, request } from "@playwright/test";
import { runFiles } from "./auth";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:5173";

export const EVIDENCE_DIR = path.resolve(import.meta.dirname, "evidence");

/** Saves a screenshot that `scripts/publish_evidence.py` can attach to a pull request. */
export async function evidence(page: Page, name: string) {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE_DIR, `${name}.png`) });
}

/** This worker's run account (made by global-setup) and its personal API token. */
export function runAccount(): { username: string; id: number; token: string } {
  return JSON.parse(readFileSync(runFiles().run, "utf8"));
}

/** An API context that acts as this run's account with its personal token: the way Claude does. */
export async function apiContext(): Promise<APIRequestContext> {
  return request.newContext({ baseURL: BASE, extraHTTPHeaders: { Authorization: `Bearer ${runAccount().token}` } });
}

/** An API context signed in with a saved browser session (cookie plus the CSRF header). */
export async function sessionApi(state = runFiles().state): Promise<APIRequestContext> {
  const probe = await request.newContext({ baseURL: BASE, storageState: state });
  const csrf = ((await (await probe.get("/api/auth/me")).json()) as { csrf_token: string }).csrf_token;
  await probe.dispose();
  return request.newContext({ baseURL: BASE, storageState: state, extraHTTPHeaders: { "X-CSRF-Token": csrf } });
}

export type Seed = {
  api: APIRequestContext;
  project: { id: number; slug: string; name: string };
  boardSlug: string;
  columns: Record<string, number>;
  /** Creates a task in a column (by name); returns its id. */
  task: (title: string, column: string, extra?: Record<string, unknown>) => Promise<number>;
  cleanup: () => Promise<void>;
};

/** A throwaway project with one board, so tests never touch (or depend on) real data. */
export async function seedProject(label: string): Promise<Seed> {
  const api = await apiContext();
  // Random, not time-based alone: two workers can seed the same label at once (TT-039).
  const name = `E2E ${label} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const created = await api.post("/api/projects", { data: { name, color: "#4f7cff", first_admin_username: runAccount().username } });
  expect(created.ok()).toBeTruthy();
  const project = await created.json();

  const boards = await (await api.get(`/api/projects/${project.id}/boards`)).json();
  const boardSlug: string = boards[0].slug;
  const view = await (await api.get(`/api/projects/${project.id}/boards/${boardSlug}`)).json();
  const columns: Record<string, number> = Object.fromEntries(
    view.columns.map((c: { name: string; id: number }) => [c.name, c.id]),
  );

  return {
    api,
    project,
    boardSlug,
    columns,
    async task(title, column, extra = {}) {
      const res = await api.post("/api/tasks", {
        data: { project_id: project.id, column_id: columns[column], title, ...extra },
      });
      expect(res.ok(), await res.text()).toBeTruthy();
      return (await res.json()).id as number;
    },
    async cleanup() {
      await api.delete(`/api/projects/${project.id}`);
      await api.dispose();
    },
  };
}
