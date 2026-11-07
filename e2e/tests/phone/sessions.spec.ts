import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../../helpers";

// TT-061 on a phone: the agents' chevron is a 44px target and folds them as on a desktop.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("phone session agents");
  const parent = randomUUID();
  await seed.api.post("/api/sessions", { data: { external_session_id: parent, project_id: seed.project.id, title: "Phone session" } });
  for (const type of ["explore-a", "explore-b"]) {
    const id = randomUUID();
    await seed.api.post("/api/sessions", { data: { external_session_id: id, parent_session_id: parent, agent_type: type } });
    await seed.api.post(`/api/sessions/${id}/end`, { data: { summary: "" } });
  }
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("the chevron is a 44px target and shows the agents", async ({ page }) => {
  // TEST-TT-061-06 verifies REQ-TT-061-06.
  await page.goto(`/sessions?project=${seed.project.id}`);
  const chevron = page.getByRole("button", { name: /^2 agents · 0 open/ });
  await expect(chevron).toHaveAttribute("aria-expanded", "false");
  const box = await chevron.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await chevron.click();
  const agents = page.getByRole("list", { name: "Agents" });
  await expect(agents.getByRole("button")).toHaveCount(2);
  await expect(agents).toHaveCSS("opacity", "1");
  await agents.getByRole("button").last().scrollIntoViewIfNeeded();
  await evidence(page, "phone-sessions-expanded");
});
