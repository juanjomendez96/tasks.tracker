import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

let seed: Seed;
let ideaId: number;

test.beforeAll(async () => {
  seed = await seedProject("ideas");
  const made = await seed.api.post("/api/ideas", {
    data: {
      project_id: seed.project.id,
      title: "Dark mode for the board",
      problem: "The board is too bright at night.",
      outcome: "A theme switch that remembers the choice.",
      impact: 4,
      effort: 2,
      tags: ["ui"],
      links: ["https://example.com/design"],
    },
  });
  ideaId = (await made.json()).id;
});

test.afterAll(async () => {
  await seed.cleanup();
});

const ideasPage = (page: import("@playwright/test").Page) => page.goto(`/p/${seed.project.slug}/ideas`);
const idea = async () => (await (await seed.api.get(`/api/ideas/${ideaId}`)).json()) as Record<string, unknown>;

test("the list of ideas uses the width of the screen", async ({ page }) => {
  await ideasPage(page);
  const list = page.getByRole("list").filter({ hasText: "Dark mode for the board" });
  await expect(list).toBeVisible();
  const box = await list.boundingBox();
  expect(box!.width).toBeGreaterThan(950);
  await evidence(page, "ideas-list");
});

test("an idea opens in a big modal where every part is edited in place", async ({ page }) => {
  await ideasPage(page);
  await page.getByRole("button", { name: /Dark mode for the board/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: /Dark mode for the board/ })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Save changes|Save idea/ })).toHaveCount(0); // no edit mode

  const size = await dialog.boundingBox();
  expect(size!.width).toBeGreaterThan(1250);

  await dialog.getByRole("button", { name: /^Title:/ }).click();
  await dialog.getByLabel("Title", { exact: true }).fill("Dark mode and themes");
  await dialog.getByLabel("Title", { exact: true }).press("Enter");

  await dialog.getByRole("button", { name: /^Problem\. Click to edit/ }).click();
  await dialog.getByLabel("Problem", { exact: true }).fill("Bright at **night**, tiring on the eyes.");
  await dialog.getByRole("button", { name: "Save problem" }).click();
  await expect(dialog.locator("strong", { hasText: "night" })).toBeVisible();

  await dialog.getByRole("button", { name: /^Notes\. Click to edit/ }).click();
  await dialog.getByLabel("Notes", { exact: true }).fill("Start from the presets.");
  await dialog.getByRole("button", { name: "Save notes" }).click();

  await dialog.getByLabel("Impact", { exact: true }).selectOption("5");
  await dialog.getByLabel("Effort", { exact: true }).selectOption("");
  await dialog.getByLabel("Status", { exact: true }).selectOption("exploring");

  await dialog.getByRole("button", { name: "Tag", exact: true }).click();
  await dialog.getByLabel("Tag", { exact: true }).fill("theme");
  await dialog.getByLabel("Tag", { exact: true }).press("Enter");

  await dialog.getByRole("button", { name: "Link", exact: true }).click();
  await dialog.getByLabel("Link", { exact: true }).fill("https://example.com/mock");
  await dialog.getByLabel("Link", { exact: true }).press("Enter");
  // wait for the new link to be saved and shown: removing the old one from stale data would undo it
  await expect(dialog.getByRole("button", { name: "Remove link https://example.com/mock" })).toBeVisible();
  await dialog.getByRole("button", { name: "Remove link https://example.com/design" }).click();

  await expect
    .poll(async () => (await idea()).title)
    .toBe("Dark mode and themes");
  await expect.poll(async () => (await idea()).status).toBe("exploring");
  expect(await idea()).toMatchObject({
    problem: "Bright at **night**, tiring on the eyes.",
    body: "Start from the presets.",
    impact: 5,
    effort: null,
    tags: ["ui", "theme"],
    links: ["https://example.com/mock"],
  });
  await evidence(page, "idea-dialog");
});

test("a new idea starts with a title and a project, then opens like any other", async ({ page }) => {
  await ideasPage(page);
  await page.getByRole("button", { name: "New idea" }).click();
  const create = page.getByRole("dialog", { name: "New idea" });
  await create.getByLabel("Title", { exact: true }).fill("Keyboard shortcuts");
  await create.getByRole("button", { name: "Create idea" }).click();

  await expect(page.getByRole("dialog").getByRole("heading", { name: /Keyboard shortcuts/ })).toBeVisible();
  const all = (await (await seed.api.get(`/api/ideas?project=${seed.project.id}`)).json()) as { title: string }[];
  expect(all.map((i) => i.title)).toContain("Keyboard shortcuts");
});

test("deleting an idea asks first, in our own dialog", async ({ page }) => {
  const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "Throwaway idea" } });
  const id = (await made.json()).id;
  await ideasPage(page);
  await page.getByRole("button", { name: /Throwaway idea/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete idea" }).click();
  const confirm = page.getByRole("dialog", { name: /Delete .*Throwaway idea/ });
  await expect(confirm).toBeVisible();
  await evidence(page, "idea-delete-confirmation");
  await confirm.getByRole("button", { name: "Delete idea" }).click();
  await expect.poll(async () => (await seed.api.get(`/api/ideas/${id}`)).status()).toBe(404);
});

test("a long list of ideas scrolls with the mouse wheel", async ({ page }) => {
  for (let n = 1; n <= 25; n++)
    await seed.api.post("/api/ideas", {
      data: { project_id: seed.project.id, title: `Scroll idea ${String(n).padStart(2, "0")}`, problem: "Filler." },
    });
  await ideasPage(page);
  const last = page.getByRole("button", { name: /Scroll idea 01/ }); // newest first, so 01 is at the bottom
  await expect(page.getByRole("button", { name: /Scroll idea 25/ })).toBeInViewport();
  await expect(last).not.toBeInViewport();

  await page.mouse.move(800, 500);
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 600);
  await expect(last).toBeInViewport();
});

test("an idea can be discarded and restored, from the list and from its dialog", async ({ page }) => {
  const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "Maybe later idea" } });
  const id = (await made.json()).id;
  const status = async () => (await (await seed.api.get(`/api/ideas/${id}`)).json()).status;
  await ideasPage(page);

  const row = page.getByRole("listitem").filter({ hasText: "Maybe later idea" });
  await row.getByRole("button", { name: "Discard" }).click();
  await expect.poll(status).toBe("discarded");
  await expect(page.getByRole("listitem").filter({ hasText: "Maybe later idea" })).toHaveCount(0);

  await page.getByRole("tab", { name: "Discarded" }).click();
  await page.getByRole("listitem").filter({ hasText: "Maybe later idea" }).getByRole("button", { name: "Restore" }).click();
  await expect.poll(status).toBe("new");

  await page.getByRole("tab", { name: "Open" }).click();
  await page.getByRole("button", { name: /Maybe later idea/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Discard idea" }).click();
  await expect.poll(status).toBe("discarded");
  await expect(dialog.getByRole("button", { name: "Restore idea" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Make tasks/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Restore idea" }).click();
  await expect.poll(status).toBe("new");
});
