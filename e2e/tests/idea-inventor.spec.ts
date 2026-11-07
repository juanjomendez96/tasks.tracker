import { type APIRequestContext, expect, test } from "@playwright/test";
import { type Person, createPerson, retire } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

// TT-047: who came up with an idea, picked in the idea dialog and shown on the Ideas list.

let seed: Seed;
let admin: APIRequestContext;
let reviewer: Person;

test.beforeAll(async () => {
  admin = await sessionApi();
  seed = await seedProject("inventor");
  reviewer = await createPerson(admin);
  const added = await seed.api.post(`/api/projects/${seed.project.id}/members`, {
    data: { username: reviewer.username, role: "reviewer" },
  });
  expect(added.ok(), await added.text()).toBeTruthy();
});

test.afterAll(async () => {
  await seed.cleanup();
  await retire(admin, reviewer);
});

test("a new idea names me as its inventor, and the dialog changes it", async ({ page }) => {
  // TEST-TT-047-08 verifies REQ-TT-047-08.
  const me = runAccount();
  await page.goto(`/p/${seed.project.slug}/ideas`);
  await page.getByRole("button", { name: "New idea" }).click();
  const create = page.getByRole("dialog", { name: "New idea" });
  await create.getByLabel("Title", { exact: true }).fill("Weekly digest email");
  await create.getByRole("button", { name: "Create idea" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: /Weekly digest email/ })).toBeVisible();
  const picker = dialog.getByLabel("Inventor", { exact: true });
  await expect(picker).toHaveValue(String(me.id));
  await expect(picker.locator(`option[value="${reviewer.id}"]`)).toHaveText(reviewer.username);
  await expect(picker.locator("option[value='']")).toHaveText("No inventor");
  await page.keyboard.press("Escape");
  await expect(page.getByText(`Idea by ${me.username}`)).toBeVisible();

  await page.getByRole("button", { name: /Weekly digest email/ }).click();
  await page.getByRole("dialog").getByLabel("Inventor", { exact: true }).selectOption(String(reviewer.id));
  await expect(page.getByRole("dialog").getByLabel("Inventor", { exact: true })).toHaveValue(String(reviewer.id));
  const ideas = async () =>
    (await (await seed.api.get(`/api/ideas?project=${seed.project.id}`)).json()) as { title: string; inventor: string | null }[];
  await expect.poll(async () => (await ideas()).find((i) => i.title === "Weekly digest email")?.inventor).toBe(reviewer.username);
  const badge = page.getByRole("dialog").getByText(reviewer.username, { exact: true }).and(page.locator(":not(option)"));
  await expect(badge).toBeVisible(); // the badge, not only the select, shows the new inventor
  await evidence(page, "idea-inventor-picker");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(`Idea by ${reviewer.username}`)).toBeVisible();
  await evidence(page, "idea-inventor-list");

  // Losing access keeps the inventor, marked "no access".
  await seed.api.delete(`/api/projects/${seed.project.id}/members/${reviewer.id}`);
  await page.reload();
  await expect(page.getByText(`Idea by ${reviewer.username}`)).toBeVisible();
  await page.getByRole("button", { name: /Weekly digest email/ }).click();
  await expect(page.getByRole("dialog").getByText("no access", { exact: true })).toBeVisible();
  await page.getByRole("dialog").getByLabel("Inventor", { exact: true }).selectOption("");
  await expect.poll(async () => (await ideas()).find((i) => i.title === "Weekly digest email")?.inventor).toBeNull();
});
