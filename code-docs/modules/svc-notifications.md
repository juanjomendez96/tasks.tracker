---
title: "services/notifications.py"
summary: "In-app notifications (TT-059, ADR-0015)"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-notifications", "notifications service"]
related: ["[[features/comments-and-mentions]]", "[[0015-notifications-one-table-per-user-events]]", "[[svc-clock]]", "[[svc-events]]", "[[svc-permissions]]", "[[svc-principal]]"]
source: ["backend/app/services/notifications.py"]
updated: 2026-11-14
---

# services/notifications.py

[Source](../../backend/app/services/notifications.py) · 175 lines

## Responsibility

In-app notifications (TT-059, ADR-0015): only `mention` so far, built to take more kinds.

A notification belongs to its recipient alone: it is listed, marked read and announced live only to
them. It is written in the transaction of the change that causes it (a comment), and access to its task
is checked when it is read, so someone who lost access sees "a task you can no longer see". Rows older
than `KEEP` are deleted by the scheduler's tick.

## Key functions

| Name | What it does |
|---|---|
| `mentioned` | The usernames a text may mention: each `@name` lower-cased, and the same name without the full stop (or dash) that ends a sentence, so that |
| `mentionable` | The mention picker's people for a task the caller can read (404 otherwise). |
| `notify_mentions` | Add a `mention` for each person the comment mentions who can read the task's project, except the author. Anyone else stays plain text, silen |
| `announce` | Tell each recipient's open pages, and nobody else's (after the commit). |
| `list_mine` | The caller's notifications, newest first; a task they cannot see now is not named. |
| `mark_read` | Mark the caller's own notifications read (ids of other people's are ignored); returns how many of theirs are still unread. |
| `prune` | Delete every notification older than `KEEP` (the scheduler's tick); returns how many. |

## Events and history

Publishes `notification.created`, `notification.read` to the SSE stream. Services publish an SSE event after the commit with `events.publish`; the stream sends it only to subscribers who can see the project (see [architecture](../architecture.md#how-a-change-reaches-the-screen)).

## Permissions

Asks `permissions` for: `readers`, `visible_projects`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/comments.py`, `api/me.py`
- MCP tools in `mcp_server.py`
- services: [comments](svc-comments.md), [home](svc-home.md), [scheduler](svc-scheduler.md)

## Uses

[clock](svc-clock.md), [events](svc-events.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [tasks](svc-tasks.md)

## Tests

- [`backend/tests/test_notifications.py`](../../backend/tests/test_notifications.py)

## See also

- Feature guide: [comments-and-mentions](../features/comments-and-mentions.md)
- [ADR-0015](../adr/0015-notifications-one-table-per-user-events.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
