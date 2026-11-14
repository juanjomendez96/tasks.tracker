---
title: "services/users.py"
summary: "Accounts"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-users", "users service"]
related: ["[[features/users-and-roles]]", "[[0003-authenticate-with-sessions-and-personal-tokens]]", "[[svc-audit]]", "[[svc-auth]]", "[[svc-clock]]", "[[svc-crypto]]"]
source: ["backend/app/services/users.py"]
updated: 2026-11-14
---

# services/users.py

[Source](../../backend/app/services/users.py) · 341 lines

## Responsibility

Accounts: the first admin from the environment, and (later) user administration.

## Key functions

| Name | What it does |
|---|---|
| `validate_username` | Takes `username`. |
| `add_user` | Create an account (no permission check: callers decide who may). Does not commit. |
| `bootstrap_admin` | Create the first application admin from TRACKER_ADMIN_* when no admin exists yet. |
| `grant_admin_everywhere` | Takes `user`. |
| `list_users` |  |
| `create_user` | The password is temporary: the person must change it at their first sign-in. |
| `update_user` | Takes `user_id`, `data`. |
| `remove_user` | Take a disabled user out of every project and board (TT-012, option a). |
| `reset_password` | Set a temporary password; the person must change it at their next sign-in. |
| `reset_mfa` | Forget the authenticator and recovery codes; the next sign-in starts enrolment again. |
| `change_own_password` | Needs the current password (a wrong one counts toward the lockout); ends other sessions. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Asks `permissions` for: `require_app_admin`. Access is decided here and in `permissions.py` only, never in a router, MCP tool or the UI.

## Used by

- REST routers: `api/auth.py`, `api/users.py`

## Uses

[audit](svc-audit.md), [auth](svc-auth.md), [clock](svc-clock.md), [crypto](svc-crypto.md), [errors](svc-errors.md), [passwords](svc-passwords.md), [permissions](svc-permissions.md), [principal](svc-principal.md), [usernames](svc-usernames.md)

## Tests

- [`backend/tests/test_accounts.py`](../../backend/tests/test_accounts.py)
- [`backend/tests/test_personal_project.py`](../../backend/tests/test_personal_project.py)
- [`backend/tests/test_users.py`](../../backend/tests/test_users.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [ADR-0003](../adr/0003-authenticate-with-sessions-and-personal-tokens.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
