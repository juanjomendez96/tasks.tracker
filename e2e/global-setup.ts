import { apiContext } from "./helpers";

/** Removes projects left behind by an earlier run that crashed before its cleanup. */
export default async function globalSetup() {
  const api = await apiContext();
  const projects = (await (await api.get("/api/projects")).json()) as { id: number; name: string }[];
  for (const p of projects) if (p.name.startsWith("E2E ")) await api.delete(`/api/projects/${p.id}`);
  await api.dispose();
}
