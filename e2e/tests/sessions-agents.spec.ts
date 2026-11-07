import { randomUUID } from "node:crypto";
import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-061: a session's background agents fold under it on the Sessions page.

let seed: Seed;

/** A session (or, with `parent`, a background agent of it) recorded as the hook would; ended unless `open`. */
async function record(title: string, { parent, open = false }: { parent?: string; open?: boolean } = {}) {
  const id = randomUUID();
  const made = await seed.api.post("/api/sessions", {
    data: parent
      ? { external_session_id: id, parent_session_id: parent, agent_type: title }
      : { external_session_id: id, project_id: seed.project.id, title },
  });
  expect(made.ok(), await made.text()).toBeTruthy();
  if (!open) await seed.api.post(`/api/sessions/${id}/end`, { data: { summary: "" } });
  return id;
}

let busy: string;
let running: string;

test.beforeAll(async () => {
  seed = await seedProject("session agents");
  busy = await record("Busy session");
  for (const type of ["explore-a", "explore-b", "explore-c"]) await record(type, { parent: busy });
  running = await record("Running session", { open: true });
  await record("done-agent", { parent: running });
  await record("live-agent", { parent: running, open: true });
  const quiet = await record("Quiet session", { open: true });
  await record("old-agent", { parent: quiet });
});

test.afterAll(async () => {
  await seed.cleanup();
});

const open = (page: Page, query = "") => page.goto(`/sessions?project=${seed.project.id}${query}`);
const item = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ has: page.getByRole("button", { name: new RegExp(`^${title}`) }) });
const toggle = (page: Page, title: string) => item(page, title).getByRole("button", { name: /agents? · \d+ open/ });

test("a session's agents fold under it; the row still opens the session", async ({ page }) => {
  // TEST-TT-061-01 verifies REQ-TT-061-01.
  await open(page);
  const chevron = toggle(page, "Busy session");
  await expect(chevron).toHaveAccessibleName(/^3 agents · 0 open · newest /);
  await expect(chevron).toHaveAttribute("aria-expanded", "false");
  await expect(item(page, "Busy session").getByRole("list", { name: "Agents" })).toHaveCount(0);
  await evidence(page, "sessions-collapsed");

  await chevron.click();
  await expect(chevron).toHaveAttribute("aria-expanded", "true");
  const agents = item(page, "Busy session").getByRole("list", { name: "Agents" });
  await expect(agents).toHaveAttribute("id", (await chevron.getAttribute("aria-controls"))!);
  await expect(agents.getByRole("button")).toHaveCount(3);
  await expect(agents).toHaveCSS("opacity", "1"); // faded in
  await evidence(page, "sessions-expanded");

  await item(page, "Busy session").getByRole("button", { name: /^Busy session/ }).click();
  await expect(page).toHaveURL(new RegExp(`session=${busy}`));
  await expect(page.getByRole("article")).toContainText("Busy session");
  await expect(chevron).toHaveAttribute("aria-expanded", "true"); // opening the row did not toggle

  await chevron.click();
  await expect(agents).toHaveCount(0);
});

test("a session with a running agent starts expanded", async ({ page }) => {
  // TEST-TT-061-02 verifies REQ-TT-061-02.
  await page.evaluate(() => localStorage.clear()).catch(() => {});
  await open(page);
  await expect(toggle(page, "Running session")).toHaveAccessibleName(/^2 agents · 1 open/);
  await expect(toggle(page, "Running session")).toHaveAttribute("aria-expanded", "true");
  await expect(item(page, "Running session").getByRole("list", { name: "Agents" }).getByRole("button")).toHaveCount(2);
  await expect(toggle(page, "Busy session")).toHaveAttribute("aria-expanded", "false");
});

test("the choice is kept after a reload", async ({ page }) => {
  // TEST-TT-061-03 verifies REQ-TT-061-03.
  await open(page);
  await toggle(page, "Running session").click(); // collapse the running one
  await toggle(page, "Busy session").click(); // expand the other
  await expect(toggle(page, "Running session")).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(toggle(page, "Running session")).toHaveAttribute("aria-expanded", "false");
  await expect(toggle(page, "Busy session")).toHaveAttribute("aria-expanded", "true");
});

test("Collapse all and Expand all", async ({ page }) => {
  // TEST-TT-061-04 verifies REQ-TT-061-04.
  await open(page);
  await page.getByRole("button", { name: "Expand all" }).click();
  for (const title of ["Busy session", "Running session", "Quiet session"])
    await expect(toggle(page, title)).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Collapse all" }).click();
  for (const title of ["Busy session", "Running session", "Quiet session"])
    await expect(toggle(page, title)).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("list", { name: "Agents" })).toHaveCount(0);
});

test("filters decide what the chevron counts", async ({ page }) => {
  // TEST-TT-061-05 verifies REQ-TT-061-05.
  await open(page, "&status=open");
  await expect(toggle(page, "Running session")).toHaveAccessibleName(/^1 agent · 1 open/);
  await expect(item(page, "Quiet session").getByRole("button", { name: /^Quiet session/ })).toBeVisible();
  await expect(toggle(page, "Quiet session")).toHaveCount(0); // its only agent has ended
});
