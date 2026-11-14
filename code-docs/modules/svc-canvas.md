---
title: "services/canvas.py"
summary: "The canvas of a project"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-canvas", "canvas service"]
related: ["[[features/canvas]]", "[[svc-boards]]", "[[svc-common]]", "[[svc-errors]]", "[[svc-events]]"]
source: ["backend/app/services/canvas.py"]
updated: 2026-11-14
---

# services/canvas.py

[Source](../../backend/app/services/canvas.py) · 299 lines

## Responsibility

The canvas of a project: sticky notes and the groups they sit in.

One canvas per project, shared by every member. Admins and editors change it, reviewers read
and comment, auditors read. Every check is made here, in the service. A change is a patch of
only the fields sent, so two people changing different things do not collide, and for the same
field the last save wins (REQ-TT-011-25).

## Key functions

| Name | What it does |
|---|---|
| `get_note` | Takes `note_id`, `action`. |
| `get_group` | Takes `group_id`, `action`. |
| `annotate` | Set the comment count the canvas shows on each note. |
| `list_canvas` | Takes `project_ref`. |
| `free_slot` | Where Claude's next note goes: below everything that is already on the canvas. |
| `create_note` | Takes `project_ref`, `data`. |
| `update_note` | Takes `note_id`, `data`. |
| `delete_note` | The note and its comments go; an idea or task it became stays. |
| `create_group` | Takes `project_ref`, `data`. |
| `update_group` | Moving a group moves its notes by the same distance, in this one transaction. |
| `delete_group` | Its notes stay where they are, without a group (the database clears their group_id). |
| `to_idea` | Make an idea in the note's project; the note stays and links to it. |
| `to_task` | Make a task on a board of the note's project (first column unless one is given). |

## Events and history

Publishes `note.created`, `note.deleted`, `note.updated`, `note_group.created`, `note_group.deleted`, `note_group.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/canvas.py`
- MCP tools in `mcp_server.py`
- services: [comments](svc-comments.md)

## Uses

[boards](svc-boards.md), [common](svc-common.md), [errors](svc-errors.md), [events](svc-events.md), [ideas](svc-ideas.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md), [tasks](svc-tasks.md)

## Tests

- [`backend/tests/test_canvas.py`](../../backend/tests/test_canvas.py)
- [`backend/tests/test_canvas_roles.py`](../../backend/tests/test_canvas_roles.py)

## See also

- Feature guide: [canvas](../features/canvas.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
