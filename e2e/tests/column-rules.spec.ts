import { type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";

// Column rules (TT-056): project admins set them per board; a drag into a column the card may not
// enter shows it as not allowed and is refused.

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("column rules");
});

test.afterAll(async () => {
  await seed.cleanup();
});

type Rules = Record<string, { columns: number[]; value: unknown }>;
const rulesNow = async (): Promise<Rules> => {
  const view = await (await seed.api.get(`/api/projects/${seed.project.id}/boards/${seed.boardSlug}`)).json();
  return view.board.rules as Rules;
};
const setRules = async (rules: Record<string, { columns: number[]; value?: unknown }>) => {
  const boards = await (await seed.api.get(`/api/projects/${seed.project.id}/boards`)).json();
  const res = await seed.api.put(`/api/boards/${boards[0].id}/rules`, { data: { rules } });
  expect(res.ok(), await res.text()).toBeTruthy();
};
const lane = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const columnOf = async (id: number) => ((await (await seed.api.get(`/api/tasks/${id}`)).json()) as { column_id: number }).column_id;

test("a project admin sets column rules in Settings and in the column options", async ({ page }) => {
  // TEST-TT-056-27 verifies REQ-TT-056-27.
  await setRules({});
  await page.goto(`/p/${seed.project.slug}/settings?board=${seed.boardSlug}#rules`);
  const output = page.getByRole("group", { name: "Output", exact: true });
  await output.getByRole("checkbox", { name: "Done" }).check();
  await expect.poll(async () => (await rulesNow()).output?.columns).toEqual([seed.columns.Done]);

  const description = page.getByRole("group", { name: "Description", exact: true });
  await description.getByRole("checkbox", { name: "Review" }).check();
  await expect.poll(async () => (await rulesNow()).description?.columns).toEqual([seed.columns.Review]);
  await description.getByLabel("Minimum length").fill("20");
  await description.getByLabel("Minimum length").blur();
  await expect.poll(async () => (await rulesNow()).description?.value).toBe(20);
  await evidence(page, "column-rules-settings");

  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  await page.getByRole("button", { name: "Column options for Done" }).click();
  const dialog = page.getByRole("dialog", { name: "Column Done", exact: true });
  const rules = dialog.getByRole("group", { name: "Rules for Done" });
  await expect(rules.getByRole("checkbox", { name: "Output" })).toBeChecked();
  await rules.getByRole("checkbox", { name: "Comment" }).check();
  await expect.poll(async () => (await rulesNow()).comment?.columns).toEqual([seed.columns.Done]);
  await evidence(page, "column-rules-column-options");
  await rules.getByRole("checkbox", { name: "Output" }).uncheck();
  await expect.poll(async () => Object.keys(await rulesNow()).sort()).toEqual(["comment", "description"]);
});

test("a drag into a column the card may not enter shows it as not allowed and is refused", async ({ page }) => {
  // TEST-TT-056-28 verifies REQ-TT-056-28.
  await setRules({ output: { columns: [seed.columns.Done] } });
  const id = await seed.task("Needs an output first", "Review");
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}`);
  const card = page.getByText("Needs an output first", { exact: true });
  const from = (await card.boundingBox())!;
  const to = (await lane(page, "Done").boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 30, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 80, { steps: 15 });

  await expect(lane(page, "Done")).toHaveAttribute("data-refused", "true");
  await expect(lane(page, "Done")).toContainText("Not allowed");
  await expect(lane(page, "Done")).toContainText("add an output");
  await expect(lane(page, "Todo")).not.toHaveAttribute("data-refused", "true");
  await evidence(page, "column-rules-refused-drag");
  await page.mouse.up();

  await expect(page.getByRole("alert")).toContainText("add an output");
  await expect(lane(page, "Review")).toContainText("Needs an output first");
  expect(await columnOf(id)).toBe(seed.columns.Review);
});
