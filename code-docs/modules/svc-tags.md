---
title: "services/tags.py"
summary: "Tag colours."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-tags", "tags service"]
related: ["[[features/customisation]]", "[[svc-errors]]", "[[svc-events]]", "[[svc-principal]]", "[[svc-projects]]"]
source: ["backend/app/services/tags.py"]
updated: 2026-11-14
---

# services/tags.py

[Source](../../backend/app/services/tags.py) · 59 lines

## Responsibility

Tag colours. Tasks keep plain text[] tags; this table only adds a colour per tag name.

## Key functions

| Name | What it does |
|---|---|
| `list_tags_for` | Takes `project_id`. |
| `list_tags` | Tags in use by the project's tasks plus any coloured tag, with usage counts. |
| `set_color` | Takes `project_id`, `name`, `data`. |
| `clear_color` | Takes `project_id`, `name`. |

## Events and history

Publishes `tag.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/customise.py`
- MCP tools in `mcp_server.py`
- services: [analytics](svc-analytics.md), [boards](svc-boards.md), [ideas](svc-ideas.md), [tasks](svc-tasks.md)

## Uses

[errors](svc-errors.md), [events](svc-events.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [customisation](../features/customisation.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
