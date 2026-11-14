---
title: "Design: TT-071"
summary: "Status: G3 approved by the maintainer (2026-11-13). ADR-0018 (images on a volume, metadata in a table), ADR-0019 (adopt Pillow)."
type: "spec"
status: "done"
tags: ["spec", "tt-071"]
aliases: ["TT-071"]
related: []
updated: 2026-11-13
---

# Design: TT-071

_Status: G3 approved by the maintainer (2026-11-13). ADR-0018 (images on a volume, metadata in a table), ADR-0019 (adopt Pillow)._

## Data (migration `0024_images`, down_revision `0023`)

`down_revision` was `0022` while TT-070 was open; it follows TT-070's `0023_idea_fields` since the rebase.
`images`:

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | `uuid4()` in Python; also the file name |
| `task_id` | FK `tasks.id` `ON DELETE SET NULL`, nullable, indexed | owner |
| `idea_id` | FK `ideas.id` `ON DELETE SET NULL`, nullable, indexed | owner |
| `uploaded_by` | FK `users.id`, nullable | the uploader (users are never deleted) |
| `content_type` | varchar(20) | `image/png`, `image/jpeg`, `image/gif`, `image/webp`, from the decoder |
| `size` | integer | bytes after re-encoding |
| `width`, `height` | integer | |
| `created_at` | timestamptz | |

`ck_images_one_owner`: `num_nonnulls(task_id, idea_id) <= 1`. Owners use `SET NULL`, not `CASCADE`: every
way a task or idea disappears (its own delete, its board's, its project's, by ORM or database cascade)
leaves an ownerless row, and one function removes those rows and their files. No backfill.

## Files
`settings.tracker_images_dir` (default `/data/images`, env `TRACKER_IMAGES_DIR`), one file per image named
`<id.hex>`, no extension. The directory is created on first write. Tests point it at a per-test temporary
directory (autouse fixture in `conftest.py`). Compose: a named volume `images` mounted at `/data/images` on
the api, in `docker-compose.yml` and again in `docker-compose.prod.yml` (which resets the api's volumes).

## Service (`services/images.py`)
- `MAX_BYTES = 10 * 1024 * 1024`, `MAX_PIXELS = 40_000_000`, `MAX_TOTAL_PIXELS = 100_000_000`,
  `FORMATS = {"PNG": "image/png", "JPEG": "image/jpeg", "GIF": "image/gif", "WEBP": "image/webp"}`.
- `clean(data) -> (bytes, content_type, width, height)`, synchronous, run with `asyncio.to_thread`:
  `Image.open(BytesIO(data), formats=list(FORMATS))` (only these decoders are tried; anything else, or a
  decode error, is `Invalid`); check `width * height` and `* n_frames` against the caps before `load()`;
  `ImageOps.exif_transpose`; save to a new buffer in the same format with only `icc_profile` passed
  (`save_all=True` for animated GIF/WebP, `quality=90` for JPEG/WebP). `Image.MAX_IMAGE_PIXELS` is set to
  `MAX_PIXELS` as a second guard.
- `add(db, principal, owner, data)`: `len(data) > MAX_BYTES` → `TooLarge` (new error, 413); `clean`; write
  the file; insert the row; `events.record(db, "task"|"idea", owner.id, "image_added", principal,
  {"image": id})`; commit; on a failed commit the file is removed. No SSE event (nothing on the board changes;
  the text that references it is saved by its own PATCH).
- `add_to_task(db, principal, task_id, data)`: `tasks.get_task(..., "comment")`; `add_to_idea`:
  `ideas.get_idea(..., "write")`.
- `read(db, principal, image_id) -> (Image, path)`: the row; owner task → `tasks.get_task(..., "read")`,
  owner idea → `ideas.get_idea(..., "read")`, neither → not found; any `NotFound` becomes
  `NotFound("image not found")` so the owner's id is not revealed.
- `list_for(db, task_id=None, idea_id=None) -> list[Image]`: for MCP (caller has already checked access).
- `purge(db)`: `DELETE FROM images WHERE task_id IS NULL AND idea_id IS NULL RETURNING id`, unlink each file
  (`missing_ok`), then commit. Unlinking before the commit means a failed commit only leaves ownerless rows
  for the next purge. Called after the commit in `tasks.delete_task`, `ideas.delete_idea`,
  `boards.delete_board`, `projects.delete_project`, and in `scheduler.tick`.
- `copy_for_task(db, idea, task, text) -> str`: for each `/api/images/<hex>` in `text` whose row belongs
  to `idea`, a new row for `task` and a copy of the file (`shutil.copyfile`, the bytes are already clean),
  and the URL replaced in the returned text; other URLs are left alone. Called by `ideas.promote_idea` for
  the single task it creates before the promotion's commit (a split promotion copies no text). A failed
  commit leaves unreferenced files, as a crashed upload does (ADR-0018).
- `tasks._summary`: `image_added` → "added an image".

## REST (`api/images.py`)
- `POST /api/tasks/{task_id}/images`, `POST /api/ideas/{idea_id}/images`: raw body (any content type;
  no multipart, so no new parser). The router reads `request.stream()` and stops at `MAX_BYTES + 1` bytes,
  then calls the service. → 201 `ImageOut {id, url, content_type, width, height, size}`.
- `GET /api/images/{image_id}` (UUID; a malformed id is 422 from FastAPI) → `FileResponse` with the stored
  type, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`,
  `Cache-Control: private, no-cache` and `ETag: "<id hex>"` (a matching `If-None-Match` is a 304 after the
  access check, so revoked access shows at once). Same origin, so the browser's `<img>` sends the session cookie;
  tokens work as bearer.
- `main.py`: `TooLarge` → 413.
- MCP coverage: the two upload routes excluded ("uploading stays in the UI, TT-071 D3"); `GET /api/images/{id}`
  excluded ("binary file; `get_task` / `get_idea` list the URLs").
- `nginx.conf`: a regex location for the two upload routes with `client_max_body_size 11m;` and a JSON
  `error_page 413`; `/api/` keeps nginx's 1 MB default.
- Security review before G4: the service checks access before reading the body (the router passes
  `request.stream()`), reads with a hard cap, caps frames at 500, decodes at most two images at once,
  writes animations from a frame generator, writes `.part` then renames, keeps an ICC profile only up to
  256 KB, `images.sweep` removes row-less files over an hour old on each tick, purge runs after the
  `*.deleted` event and never raises, and promotion skips a missing source file.

## MCP
`get_task` and `get_idea` add `"images": [{"url", "content_type", "width", "height", "size"}]`, oldest first,
`url = settings.tracker_public_url + "/api/images/" + id`. No new tool.

## Frontend
- `lib/api.ts`: `uploadImage(owner: {task: number} | {idea: number}, file: Blob) -> ImageOut`: `POST` with
  the file as the body and the CSRF header, the same error handling as other calls.
- `features/board/Images.tsx`:
  - `useImageInsert(owner, textareaRef, setDraft)`: `onPaste` / `onDrop` / `onDragOver` handlers for a
    textarea and a `pick(file)`; takes the first image file of the clipboard or drop; client pre-check
    (type and 10 MB) with the server's wording; uploads; inserts `![image](<url>)` on its own line at the
    caret; exposes `uploading` and `error`.
  - `AddImageButton`: a ghost button with an `ImagePlus` icon and a hidden
    `<input type="file" accept="image/png,image/jpeg,image/gif,image/webp">` (the phone's photo picker);
    44px on phones.
  - `MarkdownImage` + `Lightbox` (the existing `Dialog`, size `xl`, the image at natural size inside a
    scrolling box, title from the alt text).
- `MarkdownBlock`: `components.img`: `src` matching `^/api/images/[0-9a-f]{32}$` → a `button` (aria-label
  "Open image: <alt>") holding `<img loading="lazy" class="max-w-full h-auto">`, opening the lightbox and
  stopping propagation; anything else → `<a href>` with the alt text (never an `<img>`). react-markdown's
  default `urlTransform` already drops `javascript:` URLs.
- `InlineMarkdown` takes optional `images` (the owner); with it, the textarea gets the handlers, the button
  sits next to Save, Save is disabled while uploading. Clicks on an image in the read view do not enter
  edit mode (as links already do). `TaskDialog` passes `{task: id}` for description and output; `IdeaDialog`
  `{idea: id}` for body, problem, outcome (only when the person may edit, as today).
- `TaskComments`: the compose box gets the same handlers and button with `{task: id}`; canvas note threads
  do not (D4).

## SOUP
| Component | Version | Licence | Use | Known issues (checked 2026-11-13) |
|---|---|---|---|---|
| Pillow | 13.0.0 (PyPI, 2026-10-16) | MIT-CMU | decode PNG/JPEG/GIF/WebP, re-encode (ADR-0019) | none: `pip-audit` and OSV list no advisory |

## Rejected alternatives
- Bytes in Postgres (`bytea`): rejected at G1 (D1); backups grow, every read goes through the database.
- Owner FKs with `ON DELETE CASCADE` and file removal in each delete path: four places to keep in step, and a
  cascade gives no list of the files to remove.
- Hand-written EXIF strippers per format: more parser code of our own, and polyglot bytes would survive.
- Storing the bytes as sent after a magic-number check: keeps metadata and appended payloads.
- Multipart upload: needs `python-multipart` and a form; a raw body is enough for one file.
- Public or signed URLs: a leaked URL would outlive access (no public URLs, ticket).
- Images by integer id: guessable; harmless with the check, but UUIDs cost nothing.
- Lightbox state in the URL: it only enlarges what is already on screen (D10).
