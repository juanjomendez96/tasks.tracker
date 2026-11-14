---
title: "services/session_links.py"
summary: "Link the tasks Claude touches to the Claude session they were touched in (TT-025, D3)."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-session_links", "session_links service"]
related: ["[[features/claude-sessions]]", "[[0009-capture-claude-code-sessions-with-hooks]]", "[[svc-clock]]", "[[svc-principal]]"]
source: ["backend/app/services/session_links.py"]
updated: 2026-11-14
---

# services/session_links.py

[Source](../../backend/app/services/session_links.py) · 48 lines

## Responsibility

Link the tasks Claude touches to the Claude session they were touched in (TT-025, D3).

Called by the task and comment services inside their own transaction, after the change and before
their commit. It only reads and writes session rows, so it needs no access check of its own: the
caller has already been allowed to make the change.

## Key functions

| Name | What it does |
|---|---|
| `link_from_change` | On the claude channel, link the task to the person's most recent open session, once per relation, and mark that session active. Anything els |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- services: [comments](svc-comments.md), [tasks](svc-tasks.md)

## Uses

[clock](svc-clock.md), [principal](svc-principal.md)

## Tests

Covered through the services that use it.

## See also

- Feature guide: [claude-sessions](../features/claude-sessions.md)
- [ADR-0009](../adr/0009-capture-claude-code-sessions-with-hooks.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
