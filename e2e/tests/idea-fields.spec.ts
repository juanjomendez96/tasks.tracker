import { expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// TT-070: custom fields on ideas, defined in Settings and edited in the idea dialog.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("idea fields");
});

test.afterAll(async () => {
  await seed.cleanup();
});

type IdeaRow = { id: number; title: string; fields: Record<string, unknown> };
const ideaFields = async (id: number) => ((await (await seed.api.get(`/api/ideas/${id}`)).json()) as IdeaRow).fields;

test("an idea field is defined in Settings and set, cleared and kept in the idea dialog", async ({ page }) => {
  // TEST-TT-070-08 verifies REQ-TT-070-08; TEST-TT-070-09 verifies REQ-TT-070-09.
  const made = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "Referral programme" } });
  const idea = (await made.json()) as IdeaRow;
  const taskId = await seed.task("Plain task", "To do");

  // Settings: add a field that applies to ideas only.
  await page.goto(`/p/${seed.project.slug}/settings#fields`);
  const form = page.getByRole("tabpanel");
  await form.getByLabel("Label", { exact: true }).fill("Customer");
  await form.locator("label", { hasText: "Applies to" }).locator("select").selectOption("ideas");
  await form.getByRole("button", { name: "Add field" }).click();
  await expect(form.getByLabel("Applies to Customer")).toHaveValue("ideas");
  await evidence(page, "idea-fields-settings");

  // The idea dialog shows it in the right rail; the task dialog does not.
  await page.goto(`/p/${seed.project.slug}/ideas?idea=${idea.id}`);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Details", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Customer: not set. Click to edit" }).click();
  await page.keyboard.type("Acme");
  await page.keyboard.press("Enter");
  await expect.poll(() => ideaFields(idea.id)).toEqual({ customer: "Acme" });
  await expect(dialog.getByRole("button", { name: "Customer: Acme. Click to edit" })).toBeVisible();
  await evidence(page, "idea-fields-dialog");

  await page.reload();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Customer: Acme. Click to edit" })).toBeVisible();

  await page.getByRole("dialog").getByRole("button", { name: "Customer: Acme. Click to edit" }).click();
  await page.locator(":focus").fill("");
  await page.keyboard.press("Enter");
  await expect.poll(() => ideaFields(idea.id)).toEqual({});
  await expect(page.getByRole("dialog").getByRole("button", { name: "Customer: not set. Click to edit" })).toBeVisible();

  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${taskId}`);
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Plain task" })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Customer")).toHaveCount(0);

  // Settings: narrowing a field that holds values asks first, and removes them.
  await seed.api.patch(`/api/ideas/${idea.id}`, { data: { fields: { customer: "Acme" } } });
  await page.goto(`/p/${seed.project.slug}/settings#fields`);
  const select = page.getByRole("tabpanel").getByLabel("Applies to Customer");
  page.once("dialog", (d) => d.dismiss());
  await select.selectOption("tasks");
  await expect(select).toHaveValue("ideas");
  expect(await ideaFields(idea.id)).toEqual({ customer: "Acme" });
  page.once("dialog", (d) => d.accept());
  await select.selectOption("tasks");
  await expect(select).toHaveValue("tasks");
  await expect.poll(() => ideaFields(idea.id)).toEqual({});
});
