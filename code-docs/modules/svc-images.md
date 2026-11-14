---
title: "services/images.py"
summary: "Images of tasks and ideas (TT-071, ADR-0018, ADR-0019)."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-images", "images service"]
related: ["[[features/images-and-drafts]]", "[[0018-store-images-on-a-volume-with-a-metadata-table]]", "[[0019-adopt-pillow-to-check-and-re-encode-images]]", "[[svc-errors]]", "[[svc-events]]", "[[svc-ideas]]", "[[svc-principal]]"]
source: ["backend/app/services/images.py"]
updated: 2026-11-14
---

# services/images.py

[Source](../../backend/app/services/images.py) · 296 lines

## Responsibility

Images of tasks and ideas (TT-071, ADR-0018, ADR-0019).

An upload is decoded and re-encoded with Pillow, so only pixels (and a small colour profile) are
kept: no EXIF, XMP, comments or bytes after the image. The file is `<id.hex>` in the images
directory; the client's name and type are never used. Reading goes through the owner's own access
check. Nothing here logs content: at most an image id.

## Key functions

| Name | What it does |
|---|---|
| `folder` |  |
| `path_of` | Takes `image_id`. |
| `url_of` | Takes `image_id`. |
| `clean` | The image re-encoded from its pixels, its type, width and height; `Invalid` for anything that is not a PNG, JPEG, GIF or WebP within the lim |
| `add_to_task` | Anyone who may comment on the task (reviewers attach images to comments). The body is read only after that check. |
| `add_to_idea` | Takes `idea_id`, `body`. |
| `read` | The image, if the person may read its task or idea; one 404 for everything else. |
| `list_for` | The owner's images, oldest first (the caller has checked access). |
| `copy_for_task` | Give `task` its own copy of each of the idea's images that `text` references, and return the text pointing at the copies (TT-071 D11). Other |
| `purge` | Delete every image whose task or idea is gone, row and file. Called after a delete has committed, so it never raises: what it cannot do now, |
| `sweep` | Delete files older than an hour that have no row: an upload or a promotion that crashed between writing the file and committing its row, or |

## Events and history

Publishes no SSE event of its own.

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/images.py`
- MCP tools in `mcp_server.py`
- services: [boards](svc-boards.md), [ideas](svc-ideas.md), [projects](svc-projects.md), [scheduler](svc-scheduler.md), [tasks](svc-tasks.md)

## Uses

[errors](svc-errors.md), [events](svc-events.md), [ideas](svc-ideas.md), [principal](svc-principal.md), [tasks](svc-tasks.md)

## Tests

- [`backend/tests/test_images.py`](../../backend/tests/test_images.py)

## See also

- Feature guide: [images-and-drafts](../features/images-and-drafts.md)
- [ADR-0018](../adr/0018-store-images-on-a-volume-with-a-metadata-table.md)
- [ADR-0019](../adr/0019-adopt-pillow-to-check-and-re-encode-images.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
