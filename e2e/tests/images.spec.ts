import { type Locator, type Page, expect, test } from "@playwright/test";
import { type Seed, evidence, seedProject } from "../helpers";
import { stripes } from "../png";

// TT-071: images on tasks and ideas: paste, drop and pick while editing; inline; the lightbox.

let seed: Seed;

/** Fire a paste or a drop of one file on an element, as the browser would. */
async function deliver(target: Locator, kind: "paste" | "drop", bytes: Buffer, name: string, type: string) {
  await target.evaluate(
    (el, { kind, data, name, type }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(data)], name, { type }));
      const event =
        kind === "paste"
          ? new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true })
          : new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true });
      el.dispatchEvent(event);
    },
    { kind, data: [...bytes], name, type },
  );
}

const IMAGE_MD = /!\[image\]\(\/api\/images\/[0-9a-f]{32}\)/;

async function loaded(img: Locator) {
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
}

async function openTask(page: Page, id: number) {
  await page.goto(`/p/${seed.project.slug}/b/${seed.boardSlug}?task=${id}`);
  return page.getByRole("dialog");
}

test.beforeAll(async () => {
  seed = await seedProject("images");
});

test.afterAll(async () => {
  await seed.cleanup();
});

test("an image pasted into a description shows after a reload and opens in a lightbox", async ({ page }) => {
  // TEST-TT-071-11 verifies REQ-TT-071-11; TEST-TT-071-12 verifies REQ-TT-071-12; TEST-TT-071-13 verifies REQ-TT-071-13.
  const id = await seed.task("Login button is cut off", "Todo", { description: "Seen on the sign-in page." });
  const dialog = await openTask(page, id);
  await dialog.getByRole("button", { name: "Description. Click to edit" }).click();
  const box = dialog.getByRole("textbox", { name: "Description" });
  await box.press("End");
  await deliver(box, "paste", stripes(480, 240), "image.png", "image/png");
  await expect(box).toHaveValue(IMAGE_MD);
  await expect(box).toHaveValue(/^Seen on the sign-in page\.\n!\[image\]/);
  await dialog.getByRole("button", { name: "Save description" }).click();
  // The save is in the background: reload only once the server has it.
  await expect
    .poll(async () => (await (await seed.api.get(`/api/tasks/${id}`)).json()).description)
    .toMatch(IMAGE_MD);

  await page.reload();
  const img = dialog.getByRole("button", { name: "Open image" }).getByRole("img");
  await expect(img).toBeVisible();
  await loaded(img);
  const width = await img.evaluate((el) => el.getBoundingClientRect().width);
  const column = await dialog.getByRole("button", { name: "Description. Click to edit" }).evaluate((el) => el.getBoundingClientRect().width);
  expect(width).toBeLessThanOrEqual(column);
  await evidence(page, "image-inline");

  await dialog.getByRole("button", { name: "Open image" }).click();
  const lightbox = page.getByRole("dialog", { name: "Image" });
  await expect(lightbox).toBeVisible();
  await loaded(lightbox.getByRole("img"));
  await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveCount(0); // not in edit mode
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished))); // let it pop in
  await evidence(page, "image-lightbox");
  await page.keyboard.press("Escape");
  await expect(lightbox).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeVisible(); // the task stays open
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Description" })).toHaveCount(0);
});

test("an image dropped into the output and one picked for a comment are uploaded", async ({ page }) => {
  // TEST-TT-071-11 verifies REQ-TT-071-11.
  const id = await seed.task("Whiteboard notes", "Todo");
  const dialog = await openTask(page, id);
  await dialog.getByRole("button", { name: "Output. Click to edit" }).click();
  const output = dialog.getByRole("textbox", { name: "Output" });
  await deliver(output, "drop", stripes(200, 120), "board.png", "image/png");
  await expect(output).toHaveValue(IMAGE_MD);
  await dialog.getByRole("button", { name: "Save output" }).click();
  await loaded(dialog.getByRole("button", { name: "Open image" }).getByRole("img"));

  const comments = dialog.getByRole("region", { name: "Comments" });
  const chooser = page.waitForEvent("filechooser");
  await comments.getByRole("button", { name: "Add image" }).click();
  await (await chooser).setFiles({ name: "shot.png", mimeType: "image/png", buffer: stripes(160, 90) });
  const write = comments.getByLabel("Write a comment"); // a combobox: the mention picker (TT-059)
  await expect(write).toHaveValue(IMAGE_MD);
  await comments.getByRole("button", { name: "Comment" }).click();
  await loaded(comments.getByRole("listitem").getByRole("img"));
  await expect.poll(async () => (await (await seed.api.get(`/api/tasks/${id}/activity`)).json()).filter((a: { action: string }) => a.action === "image_added").length).toBe(2);
});

test("a file that is not an image is refused with the server's message", async ({ page }) => {
  // TEST-TT-071-11 verifies REQ-TT-071-11.
  const id = await seed.task("Not a picture", "Todo");
  const dialog = await openTask(page, id);
  await dialog.getByRole("button", { name: "Description. Click to edit" }).click();
  const box = dialog.getByRole("textbox", { name: "Description" });
  await deliver(box, "paste", Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), "logo.png", "image/png");
  await expect(dialog.getByText("Only PNG, JPEG, GIF or WebP images can be added")).toBeVisible();
  await expect(box).toHaveValue("");
});

test("only this app's images load; other image URLs are links", async ({ page }) => {
  // TEST-TT-071-12 verifies REQ-TT-071-12.
  const outside: string[] = [];
  await page.route("https://example.com/**", (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  const id = await seed.task("Tracking pixel", "Todo", { description: "![pixel](https://example.com/p.png)" });
  const dialog = await openTask(page, id);
  await expect(dialog.getByRole("link", { name: "pixel" })).toHaveAttribute("href", "https://example.com/p.png");
  await expect(dialog.getByRole("img")).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(outside).toEqual([]);
});

test("an idea's notes take an image", async ({ page }) => {
  // TEST-TT-071-11 verifies REQ-TT-071-11 (ideas).
  const res = await seed.api.post("/api/ideas", { data: { project_id: seed.project.id, title: "New onboarding" } });
  const idea = (await res.json()).id;
  await page.goto(`/p/${seed.project.slug}/ideas?idea=${idea}`);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Notes. Click to edit" }).click();
  const chooser = page.waitForEvent("filechooser");
  await dialog.getByRole("button", { name: "Add image" }).click();
  await (await chooser).setFiles({ name: "sketch.png", mimeType: "image/png", buffer: stripes(240, 160) });
  await expect(dialog.getByRole("textbox", { name: "Notes" })).toHaveValue(IMAGE_MD);
  await dialog.getByRole("button", { name: "Save notes" }).click();
  await loaded(dialog.getByRole("button", { name: "Open image" }).getByRole("img"));
  await evidence(page, "idea-image");
});
