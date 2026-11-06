import { readFileSync } from "node:fs";
import { type FullConfig, request } from "@playwright/test";
import { BASE, runFiles } from "./auth";

/** Deletes whatever "E2E " projects a test left behind, then disables this run's accounts. */
export default async function globalTeardown(config: FullConfig) {
  for (let slot = 0; slot < config.workers; slot++) {
    const files = runFiles(slot);
    const run = JSON.parse(readFileSync(files.run, "utf8")) as { id: number; token: string };
    const mine = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { Authorization: `Bearer ${run.token}` } });
    const projects = (await (await mine.get("/api/projects")).json()) as { id: number; name: string }[];
    for (const p of projects) if (p.name.startsWith("E2E ")) await mine.delete(`/api/projects/${p.id}`);
    await mine.dispose();

    // Accounts are never deleted: each run account is disabled (which also ends its token). The
    // bootstrap admin remains, so a run account is never the last admin.
    const probe = await request.newContext({ baseURL: BASE, storageState: files.state });
    const csrf = ((await (await probe.get("/api/auth/me")).json()) as { csrf_token: string }).csrf_token;
    await probe.dispose();
    const session = await request.newContext({ baseURL: BASE, storageState: files.state, extraHTTPHeaders: { "X-CSRF-Token": csrf } });
    await session.patch(`/api/users/${run.id}`, { data: { disabled: true } });
    await session.dispose();
  }
}
