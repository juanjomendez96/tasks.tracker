import path from "node:path";
import { request } from "@playwright/test";
import { AUTH_DIR, BASE } from "./auth";
import { runAccount } from "./helpers";

/** Deletes whatever "E2E " projects a test left behind, then disables this run's account. */
export default async function globalTeardown() {
  const run = runAccount();
  const mine = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { Authorization: `Bearer ${run.token}` } });
  const projects = (await (await mine.get("/api/projects")).json()) as { id: number; name: string }[];
  for (const p of projects) if (p.name.startsWith("E2E ")) await mine.delete(`/api/projects/${p.id}`);
  await mine.dispose();

  // Accounts are never deleted: the run's account is disabled (which also ends its token).
  const state = path.join(AUTH_DIR, "admin.json");
  const probe = await request.newContext({ baseURL: BASE, storageState: state });
  const csrf = ((await (await probe.get("/api/auth/me")).json()) as { csrf_token: string }).csrf_token;
  await probe.dispose();
  const session = await request.newContext({ baseURL: BASE, storageState: state, extraHTTPHeaders: { "X-CSRF-Token": csrf } });
  // The last admin cannot disable itself while it is the only one: the bootstrap admin remains.
  await session.patch(`/api/users/${run.id}`, { data: { disabled: true } });
  await session.dispose();
}
