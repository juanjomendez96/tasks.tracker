---
title: "services/boards.py"
summary: "Boards (a project has several) and their columns."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-boards", "boards service"]
related: ["[[features/projects-and-boards]]", "[[svc-column_rules]]", "[[svc-common]]", "[[svc-errors]]", "[[svc-events]]"]
source: ["backend/app/services/boards.py"]
updated: 2026-11-14
---

# services/boards.py

[Source](../../backend/app/services/boards.py) · 344 lines

## Responsibility

Boards (a project has several) and their columns.

## Key functions

| Name | What it does |
|---|---|
| `list_boards` | Takes `project_id`. |
| `list_all_boards` | Every board of every project the person can see, for navigation. |
| `get_board_row` | Resolve a board of the project by id or slug; None → the project's first board. |
| `create_board` | Takes `project_id`, `data`. |
| `get_board` | A board by id, if the person may do `action` in its project (else it does not exist). |
| `assignees` | Who may be assigned on a board (TT-041): its writers with an enabled account. |
| `update_board` | Takes `board_id`, `data`. |
| `reorder_boards` | Takes `project_id`, `ids`. |
| `delete_board` | Delete a board. |
| `board_view` | Everything the board screen needs, loaded in a handful of queries. |
| `resolve_column` | Find a column of the board by id or (case-insensitive) name; None → first column. |
| `add_column` | Takes `board_id`, `data`. |
| `update_column` | Takes `column_id`, `data`. |
| `reorder_columns` | Takes `board_id`, `ids`. |
| `delete_column` | Delete a column. Its tasks are never dropped silently: move them with `move_to`. |

## Events and history

Publishes `board.created`, `board.deleted`, `board.updated`, `column.created`, `column.deleted`, `column.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`, `visible_clause`, `writers`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/boards.py`, `api/projects.py`
- MCP tools in `mcp_server.py`
- services: [analytics](svc-analytics.md), [canvas](svc-canvas.md), [ideas](svc-ideas.md), [my_work](svc-my_work.md), [reports](svc-reports.md), [roadmap](svc-roadmap.md), [tasks](svc-tasks.md), [views](svc-views.md)

## Uses

[column_rules](svc-column_rules.md), [common](svc-common.md), [errors](svc-errors.md), [events](svc-events.md), [fields](svc-fields.md), [home](svc-home.md), [images](svc-images.md), [links](svc-links.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md), [tags](svc-tags.md)

## Tests

- [`backend/tests/test_boards.py`](../../backend/tests/test_boards.py)
- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [projects-and-boards](../features/projects-and-boards.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
