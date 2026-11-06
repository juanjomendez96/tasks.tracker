import { type Page, type Request, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-038: a project's Ideas page only ever asks for, and shows, that project's ideas.
let a: Seed;
let b: Seed;

test.beforeAll(async () => {
  a = await seedProject("ideas scope A");
  b = await seedProject("ideas scope B");
  for (const [seed, title] of [
    [a, "Idea of project A"],
    [b, "Idea of project B"],
  ] as const) {
    const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title } });
    expect(made.ok()).toBeTruthy();
  }
});

test.afterAll(async () => {
  await a.cleanup();
  await b.cleanup();
});

/** Holds back GET /api/projects so the page renders while the projects are still loading. */
async function delayProjects(page: Page, ms: number) {
  await page.route(/\/api\/projects(\?.*)?$/, async (route) => {
    if (route.request().method() === "GET") await new Promise((r) => setTimeout(r, ms));
    await route.continue();
  });
}

/** Every request the page makes for a list of ideas. */
function ideaRequests(page: Page): Request[] {
  const seen: Request[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/ideas") seen.push(r);
  });
  return seen;
}

test("TEST-TT-038-01: a project's Ideas page never asks for or shows another project's ideas while projects load", async ({
  page,
}) => {
  // TEST-TT-038-01 verifies REQ-TT-038-01.
  await delayProjects(page, 1500);
  const requests = ideaRequests(page);
  await page.goto(`/p/${a.project.slug}/ideas`);

  // While the projects are held back, B's idea must never appear.
  const until = Date.now() + 1800;
  while (Date.now() < until) {
    await expect(page.getByText("Idea of project B")).toHaveCount(0);
    await page.waitForTimeout(50);
  }
  await expect(page.getByText("Idea of project A")).toBeVisible();
  await expect(page.getByText("Idea of project B")).toHaveCount(0);

  expect(requests.length).toBeGreaterThan(0);
  for (const r of requests) expect(new URL(r.url()).searchParams.get("project")).toBe(String(a.project.id));
  await evidence(page, "ideas-project-scoped");
});

test("TEST-TT-038-02: an unknown project's Ideas page says not found and fetches no ideas", async ({ page }) => {
  // TEST-TT-038-02 verifies REQ-TT-038-02.
  const requests = ideaRequests(page);
  await page.goto("/p/does-not-exist-tt-038/ideas");
  await expect(page.getByText("There is no project called “does-not-exist-tt-038”")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Idea of project A")).toHaveCount(0);
  await expect(page.getByText("Idea of project B")).toHaveCount(0);
  expect(requests).toHaveLength(0);
  await evidence(page, "ideas-project-not-found");
});

test("TEST-TT-038-03: /ideas still lists the ideas of every project", async ({ page }) => {
  // TEST-TT-038-03 verifies REQ-TT-038-03.
  await page.goto("/ideas");
  await expect(page.getByRole("heading", { name: "All ideas" })).toBeVisible();
  await expect(page.getByText("Idea of project A")).toBeVisible();
  await expect(page.getByText("Idea of project B")).toBeVisible();
});
