import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../../helpers";

// Runs on the phone project only (tests/phone, TT-052).

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("phone pages");
  await seed.task("A task with a fairly long title to see how it wraps on a phone", "Backlog", {
    tags: ["mobile"],
    priority: "high",
    start_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10),
  });
  await seed.task("Done already", "Done");
  await seed.api.post("/api/ideas", { data: { title: "An idea on the phone", project_id: seed.project.id } });
});

test.afterAll(async () => {
  await seed.cleanup();
});

/** Names of the frames that scroll sideways: the document, `main`, and every full-height page frame. */
async function sidewaysFrames(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const frames = [document.documentElement, ...Array.from(document.querySelectorAll("main, main .h-full"))];
    return frames
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).slice(0, 80)} (${el.scrollWidth} > ${el.clientWidth})`);
  });
}

const routes = () => {
  const p = `/p/${seed.project.slug}`;
  return [
    ["board", `${p}/b/${seed.boardSlug}`, "Backlog"],
    ["ideas", `${p}/ideas`, "An idea on the phone"],
    ["ideas-board", `${p}/ideas?view=board`, "An idea on the phone"], // TT-058
    ["canvas", `${p}/canvas`, "New note"],
    ["analytics", `${p}/analytics`, "Throughput"],
    ["analytics-dates", `${p}/analytics?tab=dates`, "Overdue"],
    ["analytics-flow", `${p}/analytics?tab=flow`, "Reviewed"],
    ["analytics-blockers", `${p}/analytics?tab=blockers`, "Top blockers"],
    ["roadmap", `${p}/roadmap`, "Unscheduled"],
    ["settings", `${p}/settings`, "Task key"],
    ["my-work", `/me`, "My work"],
    ["all-ideas", `/ideas`, "An idea on the phone"],
    ["sessions", `/sessions`, "Claude sessions"],
    ["security", `/settings/security`, "Password and sign-in"],
    ["users", `/admin/users`, "New user"],
    ["security-events", `/admin/security-events`, "Security events"],
  ] as const;
};

test("no main route scrolls the page sideways on a phone", async ({ page }) => {
  // TEST-TT-052-01 verifies REQ-TT-052-01.
  test.setTimeout(90_000);
  const failures: string[] = [];
  for (const [name, url, text] of routes()) {
    await page.goto(url);
    await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
    await evidence(page, `phone-page-${name}`);
    for (const frame of await sidewaysFrames(page)) failures.push(`${name}: ${frame}`);
  }
  expect(failures).toEqual([]);
});

const box = async (locator: ReturnType<Page["locator"]>) => {
  const b = await locator.boundingBox();
  if (!b) throw new Error("not on screen");
  return b;
};

test("an idea's actions sit under its text, and the roadmap's rail leaves room for the timeline", async ({ page }) => {
  // TEST-TT-052-08 verifies REQ-TT-052-08.
  await page.goto(`/p/${seed.project.slug}/ideas`);
  const row = page.getByRole("listitem").filter({ hasText: "An idea on the phone" });
  const title = await box(row.getByText("An idea on the phone"));
  const discard = await box(row.getByRole("button", { name: "Discard" }));
  expect(discard.y).toBeGreaterThanOrEqual(title.y + title.height);
  expect(title.height).toBeLessThan(32); // one line, not squeezed into a narrow column
  await evidence(page, "phone-ideas");

  await page.goto(`/p/${seed.project.slug}/roadmap`);
  const rail = await box(page.getByRole("list", { name: "Tasks on the roadmap" }));
  expect(rail.width).toBe(128);
  const scroller = page.getByLabel("Scrollable roadmap");
  const [scrollWidth, clientWidth] = await scroller.evaluate((el) => [el.scrollWidth, el.clientWidth]);
  expect(scrollWidth).toBeGreaterThan(clientWidth); // pans inside its own box
  await evidence(page, "phone-roadmap");
});
