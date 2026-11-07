import { type Locator, type Page, expect, test } from "@playwright/test";
import { createPerson, retire, runFiles } from "../auth";
import { type Seed, evidence, runAccount, seedProject, sessionApi } from "../helpers";

const ADMIN_STATE = runFiles().state;

let seed: Seed;

test.beforeAll(async () => {
  seed = await seedProject("canvas");
});

test.afterAll(async () => {
  await seed.cleanup();
});

type ApiNote = { id: number; text: string; x: number; y: number; width: number; height: number; color: string; group_id: number | null };

export const canvasUrl = (s: Seed) => `/p/${s.project.slug}/canvas`;
export const openCanvas = async (page: Page, s: Seed = seed) => {
  await page.goto(canvasUrl(s));
  await expect(page.getByRole("region", { name: "Canvas" })).toBeVisible();
};
export const note = (page: Page, text: string) => page.getByRole("article").filter({ hasText: text });
export const addNote = async (s: Seed, text: string, x = 0, y = 0, extra: Record<string, unknown> = {}) => {
  const res = await s.api.post(`/api/projects/${s.project.id}/notes`, { data: { text, x, y, ...extra } });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()) as ApiNote;
};
export const notesOf = async (s: Seed) => ((await (await s.api.get(`/api/projects/${s.project.id}/canvas`)).json()) as { notes: ApiNote[] }).notes;
export const noteById = async (s: Seed, id: number) => (await notesOf(s)).find((n) => n.id === id)!;
export const clearCanvas = async (s: Seed) => {
  for (const n of await notesOf(s)) await s.api.delete(`/api/notes/${n.id}`);
};

/** Drags with the mouse in small steps from the middle of `box` by (dx, dy) screen pixels. */
export async function dragBy(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx / 2, from.y + dy / 2, { steps: 4 });
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 4 });
  await page.mouse.up();
}
export const centre = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height - 12, box: b };
};

test.describe("notes on the canvas", () => {
  test.beforeEach(async () => clearCanvas(seed));

  test("create, edit in place, recolour, move, resize and delete a note", async ({ page }) => {
    // TEST-TT-011-23 verifies REQ-TT-011-01, REQ-TT-011-03, REQ-TT-011-04 and REQ-TT-011-05.
    await openCanvas(page);
    await page.getByRole("button", { name: "New note" }).click();
    const editor = page.getByRole("textbox", { name: "Note text" });
    await expect(editor).toBeFocused();
    await editor.fill("Try a Kanban for the support team");
    await editor.press("Control+Enter");
    const card = note(page, "Try a Kanban for the support team");
    await expect(card).toBeVisible();
    await expect.poll(async () => (await notesOf(seed)).map((n) => n.text)).toEqual(["Try a Kanban for the support team"]);
    const id = (await notesOf(seed))[0].id;

    // edit in place: one PATCH of only the text
    const patches: string[] = [];
    page.on("request", (r) => r.method() === "PATCH" && r.url().includes(`/api/notes/${id}`) && patches.push(r.postData() ?? ""));
    await card.getByText("Try a Kanban").click();
    await page.getByRole("textbox", { name: "Note text" }).fill("Try a Kanban for support and sales");
    await page.getByRole("textbox", { name: "Note text" }).press("Control+Enter");
    await expect(note(page, "support and sales")).toBeVisible();
    await expect.poll(async () => (await noteById(seed, id)).text).toBe("Try a Kanban for support and sales");
    expect(patches).toEqual([JSON.stringify({ text: "Try a Kanban for support and sales" })]);

    // Escape leaves the text as it was
    await note(page, "support and sales").getByText("support and sales").click();
    await page.getByRole("textbox", { name: "Note text" }).fill("never saved");
    await page.getByRole("textbox", { name: "Note text" }).press("Escape");
    await expect(note(page, "support and sales")).toBeVisible();
    expect((await noteById(seed, id)).text).toBe("Try a Kanban for support and sales");

    // colour
    await note(page, "support and sales").hover();
    await note(page, "support and sales").getByRole("button", { name: "Colour" }).click();
    await page.getByRole("button", { name: "Blue", exact: true }).click();
    await expect.poll(async () => (await noteById(seed, id)).color).toBe("blue");

    // move by dragging: x and y change by the distance dragged (zoom is 100 %)
    const before = await noteById(seed, id);
    const grab = await centre(note(page, "support and sales"));
    await dragBy(page, grab, 160, 90);
    await expect.poll(async () => (await noteById(seed, id)).x).toBeCloseTo(before.x + 160, 0);
    expect((await noteById(seed, id)).y).toBeCloseTo(before.y + 90, 0);

    // resize with the corner handle
    const sized = await noteById(seed, id);
    const handle = await (await note(page, "support and sales").getByRole("button", { name: "Resize note" }).boundingBox())!;
    await dragBy(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }, 60, 40);
    await expect.poll(async () => (await noteById(seed, id)).width).toBe(sized.width + 60);
    expect((await noteById(seed, id)).height).toBe(sized.height + 40);
    await evidence(page, "canvas-notes");

    // delete asks first
    await note(page, "support and sales").hover();
    await note(page, "support and sales").getByRole("button", { name: "Delete note" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    expect(await notesOf(seed)).toHaveLength(1);
    await note(page, "support and sales").hover();
    await note(page, "support and sales").getByRole("button", { name: "Delete note" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete note" }).click();
    await expect(note(page, "support and sales")).toHaveCount(0);
    await expect.poll(async () => (await notesOf(seed)).length).toBe(0);
  });

  test("a note's tools appear only on hover or keyboard focus, and Tab reaches them", async ({ page }) => {
    await clearCanvas(seed);
    await addNote(seed, "Reach me by keyboard", 40, 40);
    await openCanvas(page);
    const card = note(page, "Reach me by keyboard");
    // not mounted until needed: 300 notes would otherwise carry 2,000 hidden buttons
    await expect(card.getByRole("button", { name: "Make idea" })).toHaveCount(0);
    await card.focus();
    await page.keyboard.press("Tab");
    await expect(card.getByRole("button", { name: "Colour" })).toBeFocused();
    await expect(card.getByRole("button", { name: "Make idea" })).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(card.getByRole("button", { name: "Make idea" })).toHaveCount(0);
    await clearCanvas(seed);
  });

  test("double-click makes a note where you clicked; pan, zoom limits and fit all", async ({ page }) => {
    // TEST-TT-011-24 verifies REQ-TT-011-10 and REQ-TT-011-11.
    await openCanvas(page);
    const area = page.getByRole("region", { name: "Canvas" });
    const box = (await area.boundingBox())!;
    const requests: string[] = [];
    await page.mouse.dblclick(box.x + 420, box.y + 260);
    const editor = page.getByRole("textbox", { name: "Note text" });
    await expect(editor).toBeFocused();
    await editor.fill("Placed by double-click");
    await editor.press("Control+Enter");
    const card = note(page, "Placed by double-click");
    await expect(card).toBeVisible();
    const at = (await card.boundingBox())!;
    expect(Math.abs(at.x - (box.x + 420))).toBeLessThan(2);
    expect(Math.abs(at.y - (box.y + 260))).toBeLessThan(2);
    const saved = (await notesOf(seed))[0];

    // panning moves the view and sends nothing to the server
    page.on("request", (r) => requests.push(r.method() + " " + r.url()));
    await dragBy(page, { x: box.x + 900, y: box.y + 600 }, -150, -80);
    const panned = (await card.boundingBox())!;
    expect(Math.round(panned.x - at.x)).toBe(-150);
    expect(Math.round(panned.y - at.y)).toBe(-80);

    // zoom stays between 25 % and 200 %
    const level = page.getByLabel("Zoom level");
    for (let i = 0; i < 12; i++) await page.getByRole("button", { name: "Zoom out" }).click();
    await expect(level).toHaveText("25%");
    for (let i = 0; i < 20; i++) await page.getByRole("button", { name: "Zoom in" }).click();
    await expect(level).toHaveText("200%");
    await page.mouse.move(box.x + 500, box.y + 300);
    await page.mouse.wheel(0, 400);
    await expect(level).not.toHaveText("200%");
    // Nothing is saved. Reads may happen meanwhile: the live refetch after the note made above can land
    // late on a busy machine, and other files' live events (a deleted project is told to everyone)
    // refetch the project list (TT-039).
    expect(requests.filter((r) => !r.startsWith("GET "))).toEqual([]);

    // fit all brings every note into view
    const far = await addNote(seed, "Far away", 3000, 2000);
    // Live updates are another test's subject: reload, so a slow stream on a busy machine cannot fail
    // this one (TT-039).
    await page.reload();
    await expect(note(page, "Far away")).toBeAttached();
    await page.getByRole("button", { name: "Fit all" }).click();
    for (const name of ["Placed by double-click", "Far away"]) {
      const b = (await note(page, name).boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(box.x - 1);
      expect(b.y).toBeGreaterThanOrEqual(box.y - 1);
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
      expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height + 1);
    }
    expect(far.id).toBeGreaterThan(saved.id);
  });

  test("another page sees every change within a second, and a moved note glides", async ({ page, browser }) => {
    // TEST-TT-011-26 verifies REQ-TT-011-12 and REQ-TT-011-13.
    const mine = await addNote(seed, "Shared note", 200, 150);
    await openCanvas(page);
    const other = await browser.newContext({ storageState: ADMIN_STATE, viewport: { width: 1440, height: 900 } });
    const theirs = await other.newPage();
    await openCanvas(theirs);
    await expect(note(theirs, "Shared note")).toBeVisible();

    // created on one page, shown on the other
    await note(page, "Shared note").hover();
    const made = await addNote(seed, "Made elsewhere", 500, 300);
    const t0 = Date.now();
    await expect(note(page, "Made elsewhere")).toBeVisible({ timeout: 1000 });
    expect(Date.now() - t0).toBeLessThan(1500);

    // text and colour
    await seed.api.patch(`/api/notes/${mine.id}`, { data: { text: "Shared note, edited", color: "green" } });
    await expect(note(theirs, "Shared note, edited")).toBeVisible({ timeout: 1000 });

    // a move by someone else glides: the note is seen part of the way, and ends in place
    const card = note(theirs, "Shared note, edited");
    const start = (await card.boundingBox())!;
    await expect(card).toHaveCSS("transition-property", /left/);
    const durations = await card.evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(durations).not.toBe("0s");
    const samples = theirs.evaluate(
      (selector) =>
        new Promise<number[]>((resolve) => {
          const el = Array.from(document.querySelectorAll("article")).find((a) => a.textContent?.includes(selector))!;
          const seen: number[] = [];
          const tick = () => {
            seen.push(el.getBoundingClientRect().x);
            if (seen.length < 40) requestAnimationFrame(tick);
            else resolve(seen);
          };
          tick();
        }),
      "Shared note, edited",
    );
    await seed.api.patch(`/api/notes/${mine.id}`, { data: { x: 700 } });
    const xs = await samples;
    const end = start.x + (700 - 200);
    expect(xs.some((x) => x > start.x + 5 && x < end - 5)).toBe(true);
    await expect.poll(async () => Math.round((await card.boundingBox())!.x)).toBe(Math.round(end));

    // a delete too
    await seed.api.delete(`/api/notes/${made.id}`);
    await expect(note(page, "Made elsewhere")).toHaveCount(0, { timeout: 1000 });
    await evidence(theirs, "canvas-live");
    await other.close();
  });

  test("with reduced motion nothing animates and a remote move jumps", async ({ browser }) => {
    // TEST-TT-011-32 verifies REQ-TT-011-29.
    const mine = await addNote(seed, "Still note", 200, 150);
    const context = await browser.newContext({ storageState: ADMIN_STATE, reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await openCanvas(page);
    const card = note(page, "Still note");
    await expect(card).toBeVisible();
    for (const el of [card, page.getByTestId("canvas-layer")]) {
      const css = await el.evaluate((e) => {
        const s = getComputedStyle(e);
        return [s.transitionDuration, s.animationDuration];
      });
      expect(css).toEqual(["0s", "0s"]);
    }
    const start = (await card.boundingBox())!;
    await seed.api.patch(`/api/notes/${mine.id}`, { data: { x: 800 } });
    await expect.poll(async () => Math.round((await card.boundingBox())!.x)).toBe(Math.round(start.x + 600));
    const jumped = await card.evaluate(
      (el) =>
        new Promise<boolean>((resolve) => {
          const x = el.getBoundingClientRect().x;
          requestAnimationFrame(() => resolve(el.getBoundingClientRect().x === x));
        }),
    );
    expect(jumped).toBe(true);
    await context.close();
  });

  test("markup in a note is shown as text and only http links are links", async ({ page }) => {
    // TEST-TT-011-33 verifies REQ-TT-011-30.
    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      d.dismiss();
    });
    await addNote(seed, '<script>window.__hacked = 1</script> <img src=x onerror="window.__hacked = 2">\n[bad](javascript:window.__hacked=3) [good](https://example.com/x)');
    await openCanvas(page);
    const card = note(page, "window.__hacked = 1");
    await expect(card).toBeVisible();
    await expect(card.locator("script, img")).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __hacked?: number }).__hacked)).toBeUndefined();
    await expect(card.getByRole("link")).toHaveCount(1);
    await expect(card.getByRole("link", { name: "good" })).toHaveAttribute("href", "https://example.com/x");
    expect(dialogs).toEqual([]);
  });

  test("300 notes show within two seconds and a drag starts within 100 ms", { tag: "@alone" }, async ({ page }) => {
    // TEST-TT-011-31 verifies REQ-TT-011-28. Measured on the dev stack (Vite dev server, not a build),
    // from a click on the Canvas tab in a running app: a cold page load would time the dev server
    // serving every module of the app, which a build bundles.
    test.setTimeout(90_000);
    const tasks = Array.from({ length: 300 }, (_, i) => i);
    for (let i = 0; i < tasks.length; i += 30)
      await Promise.all(
        tasks.slice(i, i + 30).map((n) =>
          addNote(seed, `Perf note ${n} with some **markdown** and a [link](https://example.com)`, (n % 20) * 230, Math.floor(n / 20) * 170),
        ),
      );
    await page.goto(`/p/${seed.project.slug}/ideas`);
    await expect(page.getByRole("link", { name: "Canvas", exact: true })).toBeVisible();
    const clicked = Date.now();
    await page.getByRole("link", { name: "Canvas", exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll("article").length === 300, undefined, { polling: "raf" });
    const shown = Date.now() - clicked;
    expect(shown).toBeLessThan(2000);
    console.log(`300 notes shown after ${Math.round(shown)} ms`);

    await page.getByRole("button", { name: "Fit all" }).click();
    const target = page.getByRole("article").filter({ hasText: "Perf note 0 " });
    const box = (await target.boundingBox())!;
    const start = page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let down = 0;
          window.addEventListener("pointerdown", () => (down = performance.now()), { capture: true, once: true });
          const watch = new MutationObserver(() => {
            const el = document.querySelector<HTMLElement>('article[data-note-id] [data-x]') ?? document.querySelector<HTMLElement>("article[data-dragging]");
            if (el) {
              watch.disconnect();
              resolve(performance.now() - down);
            }
          });
          watch.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-dragging"] });
        }),
    );
    await page.mouse.move(box.x + 5, box.y + 5);
    // The press and the first move are sent without waiting for each other, as a real hand would.
    await Promise.all([page.mouse.down(), page.mouse.move(box.x + 15, box.y + 15)]);
    const took = await start;
    await page.mouse.up();
    console.log(`drag started ${Math.round(took)} ms after the press`);
    expect(took).toBeLessThan(100);
  });
});

type ApiGroup = { id: number; title: string; color: string; x: number; y: number; width: number; height: number };
const groupsOf = async (s: Seed) => ((await (await s.api.get(`/api/projects/${s.project.id}/canvas`)).json()) as { groups: ApiGroup[] }).groups;
const addGroup = async (s: Seed, data: Record<string, unknown>) => {
  const res = await s.api.post(`/api/projects/${s.project.id}/note-groups`, { data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()) as ApiGroup;
};
const groupBox = (page: Page, title: string) => page.getByRole("group", { name: `Group ${title}` });

test.describe("groups", () => {
  test.beforeEach(async () => {
    await clearCanvas(seed);
    for (const g of await groupsOf(seed)) await seed.api.delete(`/api/note-groups/${g.id}`);
  });

  test("a group moves with its notes, a note dragged out leaves it and one dragged in joins it", async ({ page }) => {
    // TEST-TT-011-25 verifies REQ-TT-011-06, REQ-TT-011-07 and REQ-TT-011-08.
    const g = await addGroup(seed, { title: "Support ideas", color: "blue", x: 100, y: 100, width: 520, height: 340 });
    const a = await addNote(seed, "Inside one", 130, 150, { group_id: g.id, color: "yellow" });
    const b = await addNote(seed, "Inside two", 360, 250, { group_id: g.id, color: "pink" });
    const c = await addNote(seed, "Outside note", 760, 150, { color: "green" });
    await openCanvas(page);
    await expect(groupBox(page, "Support ideas")).toBeVisible();

    // dragging the header moves the group and, in one step, the notes in it
    const header = groupBox(page, "Support ideas").locator("header");
    const hb = (await header.boundingBox())!;
    await dragBy(page, { x: hb.x + hb.width - 90, y: hb.y + hb.height / 2 }, 120, 60);
    await expect.poll(async () => (await groupsOf(seed))[0].x).toBeCloseTo(220, 0);
    expect((await groupsOf(seed))[0].y).toBeCloseTo(160, 0);
    const moved = Object.fromEntries((await notesOf(seed)).map((n) => [n.id, n]));
    expect([moved[a.id].x, moved[a.id].y]).toEqual([250, 210]);
    expect([moved[b.id].x, moved[b.id].y]).toEqual([480, 310]);
    expect([moved[c.id].x, moved[c.id].y]).toEqual([760, 150]);
    await evidence(page, "canvas-groups");

    // drag a note out: its centre ends outside every group, so it leaves
    const out = await centre(note(page, "Inside one"));
    await dragBy(page, out, 0, 240);
    await expect.poll(async () => (await noteById(seed, a.id)).group_id).toBeNull();
    expect((await noteById(seed, b.id)).group_id).toBe(g.id);

    // drag it back in: it joins the group again
    const back = await centre(note(page, "Inside one"));
    await dragBy(page, back, 0, -200);
    await expect.poll(async () => (await noteById(seed, a.id)).group_id).toBe(g.id);

    // a group made on the canvas can be titled, recoloured, resized and deleted, keeping its notes
    await page.getByRole("button", { name: "New group" }).click();
    await expect.poll(async () => (await groupsOf(seed)).length).toBe(2);
    const fresh = groupBox(page, "without a title");
    await fresh.getByRole("button", { name: /Group title/ }).click();
    await fresh.getByRole("textbox", { name: "Group title" }).fill("Later");
    await fresh.getByRole("textbox", { name: "Group title" }).press("Enter");
    await expect(groupBox(page, "Later")).toBeVisible();
    await groupBox(page, "Later").getByRole("button", { name: "Group colour" }).click();
    await groupBox(page, "Later").getByRole("button", { name: "Pink", exact: true }).click();
    await expect.poll(async () => (await groupsOf(seed)).find((x) => x.title === "Later")?.color).toBe("pink");
    const handle = (await groupBox(page, "Later").getByRole("button", { name: "Resize group" }).boundingBox())!;
    const before = (await groupsOf(seed)).find((x) => x.title === "Later")!;
    await dragBy(page, { x: handle.x + 6, y: handle.y + 6 }, 40, 30);
    await expect.poll(async () => (await groupsOf(seed)).find((x) => x.title === "Later")?.width).toBe(before.width + 40);

    await groupBox(page, "Support ideas").getByRole("button", { name: "Delete group" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete group" }).click();
    await expect(groupBox(page, "Support ideas")).toHaveCount(0);
    await expect.poll(async () => (await groupsOf(seed)).length).toBe(1);
    const left = await notesOf(seed);
    expect(left).toHaveLength(3); // no note was deleted
    expect(left.every((n) => n.group_id === null)).toBe(true);
  });
});

/** Adds a note the way Claude does: through the MCP tool, with the run account's personal token. */
async function claudeAddsNote(s: Seed, text: string) {
  const base = process.env.E2E_API_URL ?? "http://localhost:8000";
  const res = await s.api.post(`${base}/mcp`, {
    headers: { Authorization: `Bearer ${runAccount().token}`, Accept: "application/json, text/event-stream" },
    data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "add_note", arguments: { project: s.project.slug, text } } },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  expect(await res.text()).not.toContain('"isError":true');
}

test.describe("converting notes, authors and comments", () => {
  test.beforeEach(async () => {
    await clearCanvas(seed);
  });

  test("make idea and make task from a note, and the note shows what it became", async ({ page }) => {
    // TEST-TT-011-27 verifies REQ-TT-011-14, REQ-TT-011-15 and REQ-TT-011-16.
    const made = await addNote(seed, "Onboarding checklist for new hires\nWith a buddy for week one", 120, 140);
    await openCanvas(page);
    const card = note(page, "Onboarding checklist");
    await card.hover();
    await card.getByRole("button", { name: "Make idea" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Title")).toHaveValue("Onboarding checklist for new hires");
    await expect(dialog.getByLabel("Problem")).toHaveValue("Onboarding checklist for new hires\nWith a buddy for week one");
    await dialog.getByLabel("Title").fill("Onboarding checklist");
    await evidence(page, "canvas-convert");
    await dialog.getByRole("button", { name: "Make idea" }).click();
    await expect(dialog).toHaveCount(0);
    const ideas = (await (await seed.api.get(`/api/ideas?project=${seed.project.id}`)).json()) as { id: number; title: string; status: string }[];
    expect(ideas.map((i) => [i.title, i.status])).toEqual([["Onboarding checklist", "new"]]);
    await expect(card.getByRole("link", { name: `Idea #${ideas[0].id}` })).toBeVisible();

    await card.hover();
    await card.getByRole("button", { name: "Make task" }).click();
    await expect(page.getByRole("dialog").getByLabel("Board")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Make task" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const seen = await noteById(seed, made.id);
    const full = ((await (await seed.api.get(`/api/projects/${seed.project.id}/canvas`)).json()) as { notes: { id: number; became_task_key: string; became_task_id: number }[] }).notes[0];
    expect(full.became_task_key).toMatch(/-001$/);
    await expect(card.getByRole("link", { name: full.became_task_key })).toBeVisible();
    const task = (await (await seed.api.get(`/api/tasks/${full.became_task_id}`)).json()) as { title: string; description: string };
    expect(task.title).toBe("Onboarding checklist for new hires");
    expect(task.description).toContain("With a buddy");
    expect(seen.id).toBe(made.id);
    await evidence(page, "canvas-converted");
    // the link opens the task
    await card.getByRole("link", { name: full.became_task_key }).click();
    await expect(page.getByRole("dialog").getByText("Onboarding checklist for new hires").first()).toBeVisible();
  });

  test("a note Claude wrote carries a Claude badge and a note written by a person does not", async ({ page }) => {
    // TEST-TT-011-28 verifies REQ-TT-011-17.
    await addNote(seed, "From a person", 100, 100);
    await claudeAddsNote(seed, "From Claude");
    await openCanvas(page);
    // REQ-TT-011-17: each note shows who made it; Claude's also carries the Claude marker
    const who = runAccount().username;
    await expect(note(page, "From Claude").getByText(who, { exact: true })).toBeVisible();
    await expect(note(page, "From Claude").getByText("Claude", { exact: true })).toBeVisible();
    await expect(note(page, "From a person").getByText(who, { exact: true })).toBeVisible();
    await expect(note(page, "From a person").getByText("Claude", { exact: true })).toHaveCount(0);
    expect((await (await seed.api.get(`/api/projects/${seed.project.id}/canvas`)).json()).notes.map((n: { author: string }) => n.author).sort()).toEqual(["claude", "user"]);
    await evidence(page, "canvas-claude-note");
  });

  test("comment on a note: count on the card, thread of its own, deleting comments", async ({ page }) => {
    // TEST-TT-011-29 verifies REQ-TT-011-18.
    const a = await addNote(seed, "Talk about pricing", 100, 100);
    await addNote(seed, "Another note", 400, 100);
    const task = await seed.task("A task with a comment", "Todo");
    await seed.api.post(`/api/tasks/${task}/comments`, { data: { body: "Only on the task" } });
    await openCanvas(page);
    const card = note(page, "Talk about pricing");
    await card.hover();
    await card.getByRole("button", { name: "Comments", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const thread = dialog.getByRole("region", { name: "Comments" });
    await thread.getByLabel("Write a comment").fill("Let us ask **sales**");
    await thread.getByRole("button", { name: "Comment", exact: true }).click();
    await expect(thread.locator("strong", { hasText: "sales" })).toBeVisible();
    await expect(thread.getByText("Only on the task")).toHaveCount(0);
    await evidence(page, "canvas-note-thread");
    await page.keyboard.press("Escape");
    await expect(card.getByRole("button", { name: "1 comments" })).toBeVisible();
    await expect(note(page, "Another note").getByRole("button", { name: /comments/ })).toHaveCount(0);

    // another page adds one: the count follows live
    await seed.api.post(`/api/notes/${a.id}/comments`, { data: { body: "Second" } });
    await expect(card.getByRole("button", { name: "2 comments" })).toBeVisible();
    await card.getByRole("button", { name: "2 comments" }).click();
    const items = page.getByRole("dialog").getByRole("listitem");
    await expect(items).toHaveCount(2);
    await items.first().getByRole("button", { name: "Delete comment" }).click();
    await expect(items).toHaveCount(1);
    expect(((await (await seed.api.get(`/api/tasks/${task}/comments`)).json()) as unknown[]).length).toBe(1);
  });
});

test.describe("roles", () => {
  test.beforeEach(async () => {
    await clearCanvas(seed);
  });

  test("reviewers comment, auditors only read, editors change, outsiders see no Canvas tab", async ({ browser }) => {
    // TEST-TT-011-30 verifies REQ-TT-011-21, REQ-TT-011-22 and REQ-TT-011-23.
    const mine = await addNote(seed, "Team note", 200, 150);
    const admin = await sessionApi();
    const people = {
      reviewer: await createPerson(admin),
      auditor: await createPerson(admin),
      editor: await createPerson(admin),
      outsider: await createPerson(admin),
    };
    try {
      for (const role of ["reviewer", "auditor", "editor"] as const)
        await seed.api.post(`/api/projects/${seed.project.id}/members`, { data: { username: people[role].username, role } });
      const open = async (who: keyof typeof people) => {
        const context = await browser.newContext({ storageState: people[who].storageState, viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();
        await page.goto(canvasUrl(seed));
        return { page, context };
      };

      // reviewer: reads and comments, changes nothing
      {
        const { page, context } = await open("reviewer");
        await expect(note(page, "Team note")).toBeVisible();
        await expect(page.getByRole("button", { name: "New note" })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "New group" })).toHaveCount(0);
        const card = note(page, "Team note");
        await card.hover();
        for (const name of ["Colour", "Make idea", "Make task", "Delete note", "Resize note"]) await expect(card.getByRole("button", { name })).toHaveCount(0);
        await expect(card.getByRole("button", { name: "Comments", exact: true })).toBeVisible();
        const area = (await page.getByRole("region", { name: "Canvas" }).boundingBox())!;
        await page.mouse.dblclick(area.x + 700, area.y + 400);
        await dragBy(page, await centre(card), 100, 80);
        await card.getByText("Team note").click();
        await expect(page.getByRole("textbox", { name: "Note text" })).toHaveCount(0);
        expect(await notesOf(seed)).toHaveLength(1);
        expect(await noteById(seed, mine.id)).toMatchObject({ x: 200, y: 150 });
        await card.hover();
        await evidence(page, "canvas-roles");
        await card.getByRole("button", { name: "Comments", exact: true }).click();
        const thread = page.getByRole("dialog").getByRole("region", { name: "Comments" });
        await thread.getByLabel("Write a comment").fill("Reviewed, looks fine");
        await thread.getByRole("button", { name: "Comment", exact: true }).click();
        await expect(thread.getByText("Reviewed, looks fine")).toBeVisible();
        await expect(thread.getByRole("button", { name: "Delete comment" })).toHaveCount(0);
        await context.close();
      }

      // auditor: reads only, not even comments
      {
        const { page, context } = await open("auditor");
        await expect(note(page, "Team note")).toBeVisible();
        await expect(page.getByRole("button", { name: "New note" })).toHaveCount(0);
        const card = note(page, "Team note");
        await card.hover();
        await card.getByRole("button", { name: /^\d+ comments$/ }).click();
        const thread = page.getByRole("dialog").getByRole("region", { name: "Comments" });
        await expect(thread.getByText("Reviewed, looks fine")).toBeVisible();
        await expect(thread.getByLabel("Write a comment")).toHaveCount(0);
        await context.close();
      }

      // editor: all the controls
      {
        const { page, context } = await open("editor");
        await expect(page.getByRole("button", { name: "New note" })).toBeVisible();
        const card = note(page, "Team note");
        await card.hover();
        for (const name of ["Colour", "Make idea", "Make task", "Delete note", "Resize note"]) await expect(card.getByRole("button", { name })).toHaveCount(1);
        await context.close();
      }

      // a person who is not a member never sees the canvas, nor its tab
      {
        const { page, context } = await open("outsider");
        await expect(page.getByText(/There is no project called/)).toBeVisible();
        await expect(page.getByRole("link", { name: "Canvas" })).toHaveCount(0);
        await expect(page.getByText("Team note")).toHaveCount(0);
        const denied = await people.outsider.api.get(`/api/projects/${seed.project.id}/canvas`);
        expect(denied.status()).toBe(404);
        await context.close();
      }
    } finally {
      await retire(admin, ...Object.values(people));
      await admin.dispose();
    }
  });
});
