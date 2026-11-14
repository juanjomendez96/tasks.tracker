---
title: "services/audit.py"
summary: "Security events (sign-ins, lockouts, role changes...) in the same append-only activity log."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-audit", "audit service"]
related: ["[[features/users-and-roles]]", "[[svc-principal]]"]
source: ["backend/app/services/audit.py"]
updated: 2026-11-14
---

# services/audit.py

[Source](../../backend/app/services/audit.py) · 48 lines

## Responsibility

Security events (sign-ins, lockouts, role changes...) in the same append-only activity log.

Typed arguments only: callers pass ids, role names and reasons, never a secret value.

## Key functions

| Name | What it does |
|---|---|
| `security_event` | Add a security row to the current transaction (caller commits). |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- services: [auth](svc-auth.md), [export](svc-export.md), [memberships](svc-memberships.md), [reports](svc-reports.md), [tokens](svc-tokens.md), [users](svc-users.md)

## Uses

[principal](svc-principal.md)

## Tests

- [`backend/tests/test_audit.py`](../../backend/tests/test_audit.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
