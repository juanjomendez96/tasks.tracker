---
title: "Images and drafts"
summary: "Images pasted or uploaded into tasks and ideas (checked, stripped of metadata and access-controlled) and drafts of unsaved text kept in the browser and told apart from saved text."
type: "feature"
tags: ["feature", "images", "drafts"]
aliases: ["TT-071", "TT-072", "images", "drafts"]
related: ["[[features/tasks]]", "[[features/ideas]]", "[[svc-images]]", "[[ui-board]]", "[[0017-drafts-live-in-the-browser]]", "[[0018-store-images-on-a-volume-with-a-metadata-table]]", "[[0019-adopt-pillow-to-check-and-re-encode-images]]"]
source: ["backend/app/services/images.py", "backend/app/api/images.py", "frontend/src/features/board/Images.tsx", "frontend/src/features/board/useDraft.ts", "frontend/src/features/board/DraftParts.tsx", "frontend/src/lib/drafts.ts"]
updated: 2026-11-14
---

# Images and drafts

## What it does

### Images

While you edit a task's description, output or a comment, or an idea's problem, outcome or notes, paste
an image, drop one on the box or press **Add image** (on a phone it opens your photos or the camera). It
is uploaded and goes in as `![image](../..//api/images/…)`, so it shows inline, as wide as the column at most;
click it to see it full size. PNG, JPEG, GIF and WebP only, up to 10 MB. The server checks the file
itself (not its name), removes its EXIF and other metadata (a phone photo's location goes) and keeps it
upright. Only people who can see the task or idea can load it, there are no public links, and each upload
is in the task's history. Removing the markdown keeps the file; deleting the task or idea (or its board or
project) deletes its images. Promoting an idea gives the new task its own copies. Only this app's images
load in markdown: any other image URL shows as a link. Claude sees the image URLs in `get_task` and
`get_idea` but cannot upload. Back up the `images` volume together with the database.

### Drafts

Text you type into a task or an idea is kept as a **draft** until you save or discard it, so closing the
dialog, pressing Escape or reloading loses nothing. Drafts cover a task's title, description, output and
new comment, an idea's title, problem, expected outcome and notes, and the New idea and New personal task
dialogs. Pickers and dates still save at once.

- **A draft looks different from a saved field**: a dashed border and a yellow tint, a **Draft** badge and
  a sentence ("Draft — not saved", then "Saving…" and "Saved"), so it is never colour alone. Reopen the
  task and the field shows the draft with **Continue editing**, **Save** and **Discard**.
- **Closing keeps drafts, with no prompt.** The dialog says how many it holds ("2 drafts"), and a card, an
  idea row or board card and a row of My tasks show a small **Draft** mark while you have one.
- **A change from elsewhere never overwrites a draft.** If the saved text changed while you had a draft
  (another person, Claude or another tab), the field says so and offers **Show saved version**, **Keep my
  draft** and **Discard**; Save then reads **Save anyway**.
- **Where drafts live**: in this browser only, under your username, for up to 30 days (at most 50 drafts,
  100,000 characters each). They do not follow you to another browser or device. If the browser cannot
  keep one, the field says so. **Sign out deletes your drafts** from the browser; a session that merely
  ends (it expires after 12 hours) keeps them.

## How it works

- **Images.** [`images`](../modules/svc-images.md): an upload is decoded and re-encoded with Pillow ([ADR-0019](../adr/0019-adopt-pillow-to-check-and-re-encode-images.md)), so only pixels (and a small colour profile) are kept: no EXIF, XMP, comments or bytes after the image. The file is `<id.hex>` in the images directory (the `images` volume); the client's name and type are never used. A metadata row (`Image`, [ADR-0018](../adr/0018-store-images-on-a-volume-with-a-metadata-table.md)) belongs to at most one of a task or an idea. Reading goes through the owner's access check, so an image is as private as its task.
- **Limits.** The API refuses anything over 10 MB; nginx in the production build accepts up to 11 MB on the two upload routes only. A backup is the database and the volume together.
- **Clean-up.** `images.purge` removes the images of a task or idea that is gone; `images.sweep` removes files over an hour old that never got a row; `scheduler.tick` runs both as a backstop. `copy_for_task` gives a promoted idea's tasks their own copies.
- **UI.** `features/board/Images.tsx` shows and uploads them in both dialogs.
- **Drafts.** Text typed in a task or idea field is kept in the browser (`localStorage`, `src/lib/drafts.ts`, `features/board/useDraft.ts`), live across tabs, until saved or discarded ([ADR-0017](../adr/0017-drafts-live-in-the-browser.md)). A draft is never told apart by colour alone: it has a dashed border, a label and an icon (`DraftParts.tsx`). Drafts never go to the server.

## Source and tests

Source:

- [`backend/app/services/images.py`](../../backend/app/services/images.py)
- [`backend/app/api/images.py`](../../backend/app/api/images.py)
- [`frontend/src/features/board/Images.tsx`](../../frontend/src/features/board/Images.tsx)
- [`frontend/src/features/board/useDraft.ts`](../../frontend/src/features/board/useDraft.ts)
- [`frontend/src/features/board/DraftParts.tsx`](../../frontend/src/features/board/DraftParts.tsx)
- [`frontend/src/lib/drafts.ts`](../../frontend/src/lib/drafts.ts)

Module pages: [images](../modules/svc-images.md), [ui board](../modules/ui-board.md).

Interfaces:

- [REST API reference](../api/rest.md)
- MCP tools: the *Tasks* section of [mcp-tools](../mcp-tools.md)

Tests:

- [`backend/tests/test_images.py`](../../backend/tests/test_images.py)
- [`e2e/tests/images.spec.ts`](../../e2e/tests/images.spec.ts)
- [`e2e/tests/drafts.spec.ts`](../../e2e/tests/drafts.spec.ts)
- [`e2e/tests/drafts-store.spec.ts`](../../e2e/tests/drafts-store.spec.ts)
- [`e2e/tests/drafts-new.spec.ts`](../../e2e/tests/drafts-new.spec.ts)
- [`e2e/tests/drafts-contrast.spec.ts`](../../e2e/tests/drafts-contrast.spec.ts)
- [`tests/test_images_deploy.py`](../../tests/test_images_deploy.py)
- [`tests/test_draft_contrast.py`](../../tests/test_draft_contrast.py)

Decisions: [ADR-0017](../adr/0017-drafts-live-in-the-browser.md), [ADR-0018](../adr/0018-store-images-on-a-volume-with-a-metadata-table.md), [ADR-0019](../adr/0019-adopt-pillow-to-check-and-re-encode-images.md).

See also: [tasks](tasks.md), [ideas](ideas.md).
