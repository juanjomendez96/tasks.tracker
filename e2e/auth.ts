import { readFileSync } from "node:fs";
import path from "node:path";
import { type APIRequestContext, expect, request } from "@playwright/test";
import { msToNextStep, totpCode } from "./totp";

export const BASE = process.env.E2E_BASE_URL ?? "http://localhost:5173";
export const AUTH_DIR = path.resolve(import.meta.dirname, ".auth");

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
