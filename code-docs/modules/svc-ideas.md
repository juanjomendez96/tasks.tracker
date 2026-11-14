---
title: "services/ideas.py"
summary: "Ideas always belong to a project and are promoted onto a board as one task or several."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-ideas", "ideas service"]
related: ["[[features/ideas]]", "[[0016-idea-fields-share-field-definitions]]", "[[svc-boards]]", "[[svc-common]]", "[[svc-errors]]", "[[svc-events]]"]
source: ["backend/app/services/ideas.py"]
updated: 2026-11-14
---

# services/ideas.py

[Source](../../backend/app/services/ideas.py) · 331 lines

## Responsibility

Ideas always belong to a project and are promoted onto a board as one task or several. This module lists, creates, updates and deletes them, works out each idea's inventor, status progress and counts for the tabs, and promotes an idea (`Task.idea_id` links back). The inventor defaults to the creator and must be a member of the project (`permissions.readers`).

## Key functions

| Name | What it does |
|---|---|
| `resolve_inventor` | MCP's `inventor`: "" (nobody), "me", or a username. An unknown username gets the same answer as a person who may not be named. |
| `annotate` | Set `inventor_access`: whether each inventor can still see the idea's project (TT-047). |
| `inventors` | Who can be named as the idea's inventor (TT-047): the project's members, enabled. |
| `get_idea` | Takes `idea_id`, `action`. |
| `list_ideas` | `status` may be a real status or "open" (new + exploring). |
| `counts` | How many ideas per status (plus open, all and done) the person can see (TT-058). |
| `idea_detail` | Takes `idea_id`. |
| `create_idea` | Takes `data`. |
| `update_idea` | Takes `idea_id`, `data`. |
| `delete_idea` | Takes `idea_id`. |
| `promote_idea` | Turn an idea into one task, or into one task per title, on a board of its project. |

## Events and history

Publishes `idea.created`, `idea.deleted`, `idea.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`, `readers`, `visible_clause`, `who_can_see`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/ideas.py`
- MCP tools in `mcp_server.py`
- services: [canvas](svc-canvas.md), [home](svc-home.md), [images](svc-images.md)

## Uses

[boards](svc-boards.md), [common](svc-common.md), [errors](svc-errors.md), [events](svc-events.md), [fields](svc-fields.md), [images](svc-images.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md), [tasks](svc-tasks.md)

## Tests

- [`backend/tests/test_ideas.py`](../../backend/tests/test_ideas.py)
- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)

## See also

- Feature guide: [ideas](../features/ideas.md)
- [ADR-0016](../adr/0016-idea-fields-share-field-definitions.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
