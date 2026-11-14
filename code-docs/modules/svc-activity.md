---
title: "services/activity.py"
summary: "Reading the audit trail"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-activity", "activity service"]
related: ["[[features/tasks]]", "[[svc-audit]]", "[[svc-column_rules]]", "[[svc-errors]]", "[[svc-permissions]]"]
source: ["backend/app/services/activity.py"]
updated: 2026-11-14
---

# services/activity.py

[Source](../../backend/app/services/activity.py) · 189 lines

## Responsibility

Reading the audit trail: a project's activity, and the security events.

## Key functions

| Name | What it does |
|---|---|
| `list_project_activity` | What happened in a project, newest first. Anyone who can see the project may read it. |
| `list_rule_changes` | A board's latest column rule changes, newest first (TT-067): who, when and what. |
| `list_security_events` | Sign-ins, lockouts, MFA, token, role and membership changes: newest first, in sentences. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Asks `permissions` for: `authorize`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/activity.py`
- MCP tools in `mcp_server.py`
- services: [analytics](svc-analytics.md)

## Uses

[audit](svc-audit.md), [column_rules](svc-column_rules.md), [errors](svc-errors.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [projects](svc-projects.md), [tasks](svc-tasks.md)

## Tests

Covered through the services that use it.

## See also

- Feature guide: [tasks](../features/tasks.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
