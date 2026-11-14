---
title: "services/comments.py"
summary: "Comments on tasks and on canvas notes (a comment belongs to exactly one of them)."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-comments", "comments service"]
related: ["[[features/comments-and-mentions]]", "[[0007-comments-attach-to-a-task-or-a-note]]", "[[svc-canvas]]", "[[svc-errors]]", "[[svc-events]]", "[[svc-notifications]]"]
source: ["backend/app/services/comments.py"]
updated: 2026-11-14
---

# services/comments.py

[Source](../../backend/app/services/comments.py) · 77 lines

## Responsibility

Comments on tasks and on canvas notes (a comment belongs to exactly one of them).

## Key functions

| Name | What it does |
|---|---|
| `list_comments` | Takes `task_id`. |
| `add_comment` | Reviewers and above may comment; auditors only read. |
| `list_note_comments` | Takes `note_id`. |
| `add_note_comment` | Same rule as for tasks: reviewers and above may comment; auditors only read. |
| `delete_comment` | Takes `comment_id`. |

## Events and history

Publishes `comment.created`, `comment.deleted` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

Writes `ActivityLog` rows through `events.record`; the table is append-only, enforced by a trigger.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/canvas.py`, `api/comments.py`
- MCP tools in `mcp_server.py`
- services: [column_rules](svc-column_rules.md)

## Uses

[canvas](svc-canvas.md), [errors](svc-errors.md), [events](svc-events.md), [notifications](svc-notifications.md), [principal](svc-principal.md), [session_links](svc-session_links.md), [tasks](svc-tasks.md)

## Tests

- [`backend/tests/test_comments.py`](../../backend/tests/test_comments.py)
- [`backend/tests/test_permissions.py`](../../backend/tests/test_permissions.py)
- [`backend/tests/test_session_capture.py`](../../backend/tests/test_session_capture.py)

## See also

- Feature guide: [comments-and-mentions](../features/comments-and-mentions.md)
- [ADR-0007](../adr/0007-comments-attach-to-a-task-or-a-note.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
