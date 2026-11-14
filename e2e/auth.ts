import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { type APIRequestContext, expect, request } from "@playwright/test";
import { msToNextStep, totpCode } from "./totp";

export const BASE = process.env.E2E_BASE_URL ?? "http://localhost:5173";
export const AUTH_DIR = path.resolve(import.meta.dirname, ".auth");

/**
 * Each parallel worker acts as its own run account (TT-039): its projects, live events and Claude
 * sessions stay out of the other workers' pages. Playwright sets TEST_PARALLEL_INDEX in each worker.
 */
export const runFiles = (slot: number | string = process.env.TEST_PARALLEL_INDEX ?? 0) => ({
  state: path.join(AUTH_DIR, `admin-${slot}.json`),
  run: path.join(AUTH_DIR, `run-${slot}.json`),
});

type Account = { username: string; password: string; totpSecret: string };

/** The bootstrap admin: from E2E_ADMIN_* (CI), or from the TRACKER_ADMIN_* lines of ../.env. */
export function adminAccount(): Account {
  const env: Record<string, string> = {};
  try {
    for (const line of readFileSync(path.resolve(import.meta.dirname, "../.env"), "utf8").split("\n")) {
      const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
      if (m) env[m[1]] = m[2];
    }
  } catch {
    /* no .env: the E2E_ variables must be set */
  }
  const pick = (e2e: string, local: string) => process.env[e2e] ?? env[local] ?? "";
  const account = {
    username: pick("E2E_ADMIN_USERNAME", "TRACKER_ADMIN_USERNAME"),
    password: pick("E2E_ADMIN_PASSWORD", "TRACKER_ADMIN_PASSWORD"),
    totpSecret: pick("E2E_ADMIN_TOTP_SECRET", "TRACKER_ADMIN_TOTP_SECRET"),
  };
  if (!account.username || !account.password || !account.totpSecret)
    throw new Error("Set E2E_ADMIN_USERNAME, E2E_ADMIN_PASSWORD and E2E_ADMIN_TOTP_SECRET (or the TRACKER_ADMIN_* values in .env)");
  return account;
}

/**
 * Signs in through the real endpoints and returns the context holding the session cookie and the
 * CSRF value. A code works once per 30 s step, so a second sign-in within the step waits for the next.
 */
export async function signIn(account: Account): Promise<{ api: APIRequestContext; csrf: string }> {
  const api = await request.newContext({ baseURL: BASE });
  for (let attempt = 0; attempt < 2; attempt++) {
    const first = await api.post("/api/auth/sign-in", { data: { username: account.username, password: account.password } });
    expect(first.ok(), await first.text()).toBeTruthy();
    expect((await first.json()).state).toBe("totp_required");
    const done = await api.post("/api/auth/totp", { data: { code: totpCode(account.totpSecret) } });
    if (done.ok()) return { api, csrf: (await done.json()).csrf_token };
    await new Promise((r) => setTimeout(r, msToNextStep() + 500));
  }
  throw new Error("could not sign in as " + account.username);
}

export type Person = {
  username: string;
  id: number;
  password: string;
  totpSecret: string;
  /** A signed-in API context (session cookie plus CSRF header). */
  api: APIRequestContext;
  /** A saved browser session: `browser.newContext({ storageState: person.storageState })`. */
  storageState: string;
};

/**
 * A new, fully set up account made through the real endpoints: the admin creates it with a
 * temporary password, then the person enrols an authenticator and chooses their own password.
 */
export async function createPerson(
  admin: APIRequestContext,
  role: "user" | "auditor" | "admin" = "user",
  name?: string, // a chosen username (the README screenshots); default: random
): Promise<Person> {
  // Random, not time-based: spec files run on several workers at once (TT-039).
  const username = name ?? `e2e.${role}.${Math.random().toString(36).slice(2, 10)}`;
  const temporary = `temp-${Math.random().toString(36).slice(2)}-passphrase`;
  const made = await admin.post("/api/users", { data: { username, password: temporary, app_role: role } });
  expect(made.ok(), await made.text()).toBeTruthy();
  const id = (await made.json()).id as number;

  const api = await request.newContext({ baseURL: BASE });
  const first = await api.post("/api/auth/sign-in", { data: { username, password: temporary } });
  expect((await first.json()).state).toBe("enrol_required");
  const uri = ((await (await api.post("/api/auth/enrol/start")).json()) as { otpauth_uri: string }).otpauth_uri;
  const totpSecret = new URL(uri).searchParams.get("secret")!;
  const confirmed = await api.post("/api/auth/enrol/confirm", { data: { code: totpCode(totpSecret) } });
  expect(confirmed.ok(), await confirmed.text()).toBeTruthy();
  const csrf = (await confirmed.json()).csrf_token as string;
  const password = `own-${Math.random().toString(36).slice(2)}-passphrase`;
  const changed = await api.post("/api/auth/password", {
    headers: { "X-CSRF-Token": csrf },
    data: { current_password: temporary, new_password: password },
  });
  expect(changed.status()).toBe(204);

  mkdirSync(AUTH_DIR, { recursive: true });
  const storageState = path.join(AUTH_DIR, `${username}.json`);
  await api.storageState({ path: storageState });
  await api.dispose();
  const authed = await request.newContext({ baseURL: BASE, storageState, extraHTTPHeaders: { "X-CSRF-Token": csrf } });
  return { username, id, password, totpSecret, api: authed, storageState };
}

/** Accounts are never deleted: a test disables the ones it made. */
export async function retire(admin: APIRequestContext, ...people: Person[]) {
  for (const p of people) {
    await admin.patch(`/api/users/${p.id}`, { data: { disabled: true } });
    await p.api.dispose();
  }
}
