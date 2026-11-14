---
title: "services/fields.py"
summary: "Custom task fields"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-fields", "fields service"]
related: ["[[features/customisation]]", "[[0016-idea-fields-share-field-definitions]]", "[[svc-common]]", "[[svc-errors]]", "[[svc-events]]", "[[svc-permissions]]"]
source: ["backend/app/services/fields.py"]
updated: 2026-11-14
---

# services/fields.py

[Source](../../backend/app/services/fields.py) · 220 lines

## Responsibility

Custom task fields: defined per project, shared by all its boards, values live in Task.fields.

## Key functions

| Name | What it does |
|---|---|
| `list_fields` | Takes `project_id`. |
| `list_defs` | The project's definitions that apply to `kind` ("tasks" by default, "ideas"; None for all, TT-070). "both" applies to either. |
| `resolve` | A field of the project by its key or its id (MCP tools name fields by key). |
| `create_field` | Takes `project_id`, `data`. |
| `update_field` | Takes `field_id`, `data`. |
| `delete_field` | Delete a field definition and strip its values from the project's tasks and ideas. |
| `validate_values` | Validate non-null values for a task; unknown keys are an error (typos must not vanish). |
| `merge_values` | Apply a partial update: null clears a field, other values are validated and set. |
| `copyable` | An idea's values that a task made from it takes along (TT-070): the definitions that apply to both, and only values that still pass (a selec |

## Events and history

Publishes `field.created`, `field.deleted`, `field.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/customise.py`
- MCP tools in `mcp_server.py`
- services: [boards](svc-boards.md), [column_rules](svc-column_rules.md), [ideas](svc-ideas.md), [tasks](svc-tasks.md)

## Uses

[common](svc-common.md), [errors](svc-errors.md), [events](svc-events.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md)

## Tests

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [customisation](../features/customisation.md)
- [ADR-0016](../adr/0016-idea-fields-share-field-definitions.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
