---
title: "services/tasks.py"
summary: "The task itself"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-tasks", "tasks service"]
related: ["[[features/tasks]]", "[[svc-common]]", "[[svc-errors]]", "[[svc-principal]]"]
source: ["backend/app/services/tasks.py"]
updated: 2026-11-14
---

# services/tasks.py

[Source](../../backend/app/services/tasks.py) · 582 lines

## Responsibility

The task itself: create (with the per-project counter that makes the key), update (records only the fields that changed), move (checked by the column rules), delete, subtasks, assignee, pull requests, the history read back as sentences, and the search expression `search_vector` that the GIN index `ix_tasks_search` is built on.

## Key functions

| Name | What it does |
|---|---|
| `get_task` | A task by id, if the person may do `action` on its board (else it does not exist). |
| `search_vector` | The text task search looks in: the expression of the GIN index ix_tasks_search (TT-046). Literal SQL, not bind parameters, so that the plann |
| `key_condition` | A SQL condition for "TT-012" typed as text, or None when it is not a task key. |
| `resolve_id` | A task's id from its id ("12", 12) or its key ("TT-012", "tt-12"). |
| `get_task_annotated` | get_task plus link_count / blocked, for responses that render link indicators. |
| `add_pull_request` | Append a pull request link to a task (no-op if it is already there). |
| `list_subtasks` | Takes `task_id`. |
| `get_parent` | Takes `task_id`. |
| `resolve_assignee` | MCP's `assignee`: "" (nobody), "me", or a username. An unknown username gets the same answer as a person who may not be assigned. |
| `create_task` | Takes `data`. |
| `update_task` | Takes `task_id`, `data`. |
| `move_task` | Takes `task_id`, `data`. |
| `delete_task` | Takes `task_id`. |
| `search_tasks` | Takes `project_id`, `column_id`, `tag`, `q`, `limit`, `board_id`, `priority`, `field_values`, `assignee_id`, `unassigned`. |
| `list_activity` | What happened to a task, newest first, each entry as a readable sentence. |
| `activity_out` | Task history rows as sentences, in the order given (also Home's recent changes, TT-064). |
| `user_names` | Takes `ids`. |

## Events and history

Publishes `task.created`, `task.deleted`, `task.moved`, `task.updated` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Asks `permissions` for: `authorize`, `visible_clause`, `writers`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/tasks.py`
- MCP tools in `mcp_server.py`
- services: [canvas](svc-canvas.md), [comments](svc-comments.md), [home](svc-home.md), [ideas](svc-ideas.md), [images](svc-images.md), [notifications](svc-notifications.md), [sessions](svc-sessions.md)

## Uses

[common](svc-common.md), [errors](svc-errors.md), [principal](svc-principal.md)

## Tests

- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)
- [`backend/tests/test_search.py`](../../backend/tests/test_search.py)
- [`backend/tests/test_session_capture.py`](../../backend/tests/test_session_capture.py)

## See also

- Feature guide: [tasks](../features/tasks.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
