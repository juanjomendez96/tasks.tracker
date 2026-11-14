---
title: "services/views.py"
summary: "Saved views"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-views", "views service"]
related: ["[[features/views-and-filters]]", "[[svc-boards]]", "[[svc-common]]", "[[svc-errors]]", "[[svc-events]]"]
source: ["backend/app/services/views.py"]
updated: 2026-11-14
---

# services/views.py

[Source](../../backend/app/services/views.py) · 67 lines

## Responsibility

Saved views: named filter combinations shown as tabs on a board.

## Key functions

| Name | What it does |
|---|---|
| `list_views` | Takes `board_id`. |
| `create_view` | Takes `board_id`, `data`. |
| `update_view` | Takes `view_id`, `data`. |
| `delete_view` | Takes `view_id`. |

## Events and history

Publishes `view.created`, `view.deleted`, `view.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/boards.py`
- MCP tools in `mcp_server.py`

## Uses

[boards](svc-boards.md), [common](svc-common.md), [errors](svc-errors.md), [events](svc-events.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [views-and-filters](../features/views-and-filters.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
