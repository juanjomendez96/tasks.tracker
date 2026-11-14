---
title: "services/links.py"
summary: "Typed links between tasks of one project."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-links", "links service"]
related: ["[[features/subtasks-and-links]]", "[[svc-errors]]", "[[svc-events]]", "[[svc-permissions]]", "[[svc-principal]]"]
source: ["backend/app/services/links.py"]
updated: 2026-11-14
---

# services/links.py

[Source](../../backend/app/services/links.py) · 315 lines

## Responsibility

Typed links between tasks of one project.

A relationship is stored once, as `source -> target` with a canonical type. The API speaks in
perspective kinds ("blocked_by"), which map to a stored type plus whether source and target swap.

## Key functions

| Name | What it does |
|---|---|
| `tasks_key_condition` | Takes `text`. |
| `kind_from` | The link's kind as seen from `task_id`. |
| `refs` | Takes `task_ids`. |
| `search_refs` | Tasks of a project whose title contains `q` (newest first), for the link picker. |
| `list_links` | Takes `task_id`. |
| `add_link` | Takes `task_id`, `data`. |
| `remove_link` | Takes `link_id`. |
| `remove_between` | Remove the link(s) between two tasks, optionally only one kind. Returns how many. |
| `annotate` | Set link_count, blocked and the subtask counts on each task (read by TaskOut), in few queries. |

## Events and history

Publishes `link.created`, `link.deleted` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `who_can_see`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/links.py`
- MCP tools in `mcp_server.py`
- services: [analytics](svc-analytics.md), [boards](svc-boards.md), [column_rules](svc-column_rules.md), [my_work](svc-my_work.md), [search](svc-search.md), [tasks](svc-tasks.md)

## Uses

[errors](svc-errors.md), [events](svc-events.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md), [tasks](svc-tasks.md)

## Tests

- [`backend/tests/test_links.py`](../../backend/tests/test_links.py)
- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [subtasks-and-links](../features/subtasks-and-links.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
