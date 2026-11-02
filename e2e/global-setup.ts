import { mkdirSync } from "node:fs";
import path from "node:path";
import { AUTH_DIR, adminAccount, signIn } from "./auth";
import { apiContext } from "./helpers";

/** Signs in once (the browser tests reuse the session) and removes projects an earlier run left. */
export default async function globalSetup() {
  mkdirSync(AUTH_DIR, { recursive: true });
  const { api: admin } = await signIn(adminAccount());
  await admin.storageState({ path: path.join(AUTH_DIR, "admin.json") });
  await admin.dispose();

  const api = await apiContext();
  const projects = (await (await api.get("/api/projects")).json()) as { id: number; name: string }[];
  for (const p of projects) if (p.name.startsWith("E2E ")) await api.delete(`/api/projects/${p.id}`);
  await api.dispose();
}
