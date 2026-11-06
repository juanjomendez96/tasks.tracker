import { mkdirSync, writeFileSync } from "node:fs";
import type { FullConfig } from "@playwright/test";
import { AUTH_DIR, adminAccount, createPerson, runFiles, signIn } from "./auth";

/**
 * Signs in once as the bootstrap admin and creates this run's admin accounts, one per worker
 * (disabled again in the teardown), each with a personal API token and a saved browser session. The
 * tests use the token to seed data, as Claude would, and the session to drive the browser.
 */
export default async function globalSetup(config: FullConfig) {
  mkdirSync(AUTH_DIR, { recursive: true });
  const { api: bootstrap, csrf } = await signIn(adminAccount());
  const admin = await (async () => {
    // The bootstrap session needs its CSRF header on writes.
    const { request } = await import("@playwright/test");
    const state = await bootstrap.storageState();
    return request.newContext({
      baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
      storageState: state,
      extraHTTPHeaders: { "X-CSRF-Token": csrf },
    });
  })();
  for (let slot = 0; slot < config.workers; slot++) {
    const person = await createPerson(admin, "admin");
    const made = await person.api.post("/api/tokens", { data: { name: "e2e run" } });
    const token = (await made.json()).token as string;
    const files = runFiles(slot);
    writeFileSync(files.state, JSON.stringify(await person.api.storageState()));
    writeFileSync(files.run, JSON.stringify({ username: person.username, id: person.id, token }));
    await person.api.dispose();
  }
  await Promise.all([bootstrap.dispose(), admin.dispose()]);
}
