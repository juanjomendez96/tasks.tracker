---
title: "Scope: TT-071 Images on tasks and ideas"
summary: "Change type: new behaviour, released as fix: (patch) per the maintainer's standing rule. Ticket: TT-071. Status: G1 and G2+G3 approved by the maintainer (2026-11-13, relayed by the main session); see log.md."
type: "spec"
status: "done"
tags: ["spec", "tt-071"]
aliases: ["TT-071"]
related: []
updated: 2026-11-13
---

# Scope: TT-071 Images on tasks and ideas

_Change type: new behaviour, released as `fix:` (patch) per the maintainer's standing rule. Ticket: TT-071.
Status: G1 and G2+G3 approved by the maintainer (2026-11-13, relayed by the main session); see log.md._

## Goal
People add images (a screenshot of a bug, a mock-up, a whiteboard photo) to a task or an idea by pasting,
dropping or picking a file while editing its text, and see them inline in the dialog, full size on click.
An image is readable only by people who can see the task or idea it belongs to, and it goes when that task
or idea goes.

## Decisions (approved at G1 by the maintainer, 2026-11-13)
| # | Question | Decision |
|---|---|---|
| D1 | Storage | A Docker volume for the files plus a metadata table (owner task or idea, uploader, size, type), served through an authenticated `/api/images/{id}`. |
| D2 | Limits | PNG, JPEG, GIF and WebP only (no SVG, which can carry script); 10 MB at most. |
| D3 | MCP | Read only: image URLs in `get_task` / `get_idea`. Uploading stays in the UI; the upload routes get a coverage-test reason. |
| D4 | Where | Task and idea text and their comments; not canvas notes. |

Decisions taken by the building agent within the ones above (open to the maintainer at G2+G3):

| # | Question | Decision |
|---|---|---|
| D5 | Ideas have no comment thread (comments belong to a task or a note) | For ideas, D4 means the idea's three text fields (body, problem, outcome). |
| D6 | Who may upload | On a task: anyone who may comment on it (reviewer and above, so a reviewer can attach a screenshot to a comment). On an idea: anyone who may change it (editor and above). |
| D7 | Metadata | Every upload is decoded and re-encoded with Pillow (ADR-0019): EXIF, XMP, comments and trailing bytes are dropped; the EXIF orientation is applied first so photos stay upright; the ICC colour profile is kept (it is not personal data and screenshots need it). |
| D8 | Image ids | Random UUIDs; the file on disk is named by the id, never by anything the client sends. The client's file name is not stored. |
| D9 | Other image URLs in markdown | `MarkdownBlock` loads only this app's images (`/api/images/<id>`); any other image URL is shown as a link and never loaded (no tracking pixels, no third-party requests from a dialog). |
| D10 | The lightbox | Local state of the dialog, not in the URL: it only enlarges what is already on screen (an accepted exception to TT-057). |
| D11 | Promoting an idea (maintainer, G2+G3) | Each image of the idea that its text references is copied to every task created from it (a new row and a new file), and the copied text points at the copies, so deleting the idea later leaves the tasks' images intact and their access follows the task. |

## In scope
- `images` table (migration 0024) and `Image` model; files on a new `images` volume (dev and prod compose).
- `services/images.py`: check, re-encode, store, read with access, purge on delete.
- REST: `POST /api/tasks/{id}/images`, `POST /api/ideas/{id}/images` (raw body), `GET /api/images/{id}`.
- Promotion copies the idea's referenced images to each new task (D11).
- History: an `image_added` activity row on the task or idea.
- MCP: `images` in `get_task` and `get_idea` (read only); coverage reasons for the upload routes.
- UI: paste, drop and an "Add image" button in the task's description, output and comment editors and the
  idea's text editors; inline rendering; lightbox; the phone's photo picker.
- nginx (prod image) accepts uploads up to the limit.
- Docs: CLAUDE.md, README (backups of the volume), `docs/data-model.md`, `docs/mcp-tools.md`,
  `docs/architecture.md`; ADR-0018 (storage) and ADR-0019 (Pillow).

## Out of scope
Images on canvas notes, in new-task or new-idea forms, or in project or session text; uploading over MCP;
a gallery or attachment list in the dialog; deleting a single image (removing the markdown leaves the file
until the task or idea goes); non-image attachments; resizing or thumbnails; image editing or annotation;
alt-text prompts; quotas per person or project; moving images when a task is copied (there is no copy); virus scanning.

## Affected software items
| Item | Safety class | How it is affected |
|---|---|---|
| Backend API (`services/images.py`, `tasks.py`, `ideas.py`, `boards.py`, `projects.py`, `scheduler.py`, `api/images.py`, `schemas.py`, `models.py`, `config.py`) | A | New service and routes; deletes purge images. |
| MCP server | A | `get_task` / `get_idea` gain `images`. |
| Frontend (`features/board/MarkdownBlock.tsx`, `Inline.tsx`, `TaskComments.tsx`, `TaskDialog.tsx`, `features/ideas/IdeaDialog.tsx`, new `features/board/Images.tsx`, `lib/api.ts`) | A | Paste, drop, button, inline images, lightbox. |
| Database | A | Migration 0024: one new table, no backfill. |
| Deployment (`docker-compose.yml`, `docker-compose.prod.yml`, `frontend/nginx.conf`, `backend/pyproject.toml`) | A | New volume, upload size in nginx, Pillow. |

## Regulatory impact screen
| Question | Answer | Notes |
|---|---|---|
| Can this change affect patient safety or a clinical output? (ISO 14971) | no | Not a medical device. |
| Does it change how personal or health data is collected, stored, shared or deleted? (GDPR) | yes | Images may show people or places; EXIF (location, device) is removed; files are deleted with their task or idea. |
| Does it touch authentication, authorization, secrets, network exposure or logging? (ISO 27001) | yes | New upload and read routes; file uploads; same-origin image loads with the session cookie. |
| Does it create, change or delete a GxP record or its audit trail? (ALCOA+) | no | One new activity action (`image_added`); the log stays append-only. |
| Does it add or update third-party software (SOUP)? (IEC 62304) | yes | Pillow 13.0.0 (ADR-0019). |
| Does it change user-facing behavior, labeling or instructions for use? | yes | Image paste, drop and picker; external image URLs in markdown no longer load (D9). |

## Safety impact
None (class A).
