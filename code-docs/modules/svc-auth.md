---
title: "services/auth.py"
summary: "Sign-in"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-auth", "auth service"]
related: ["[[features/users-and-roles]]", "[[0003-authenticate-with-sessions-and-personal-tokens]]", "[[svc-audit]]", "[[svc-clock]]", "[[svc-crypto]]", "[[svc-errors]]"]
source: ["backend/app/services/auth.py"]
updated: 2026-11-14
---

# services/auth.py

[Source](../../backend/app/services/auth.py) · 275 lines

## Responsibility

Sign-in: password check with lockout, and sessions held in the database.

## Key functions

| Name | What it does |
|---|---|
| `class NewSession` |  |
| `is_locked` | Takes `user`, `now`. |
| `lock_user` | Load a user row for update, so the failure counter cannot be raced past. |
| `register_failure` | Count one failed step on a locked-for-update row; True when this one locks the account. |
| `password_check` | The password step. Every refusal looks the same: unknown, wrong, disabled or locked. |
| `create_session` | Complete a sign-in: reset the failure count and open a 12-hour session. |
| `resolve_session` | The live session and its enabled user for a cookie value; expired sessions are deleted. |
| `csrf_matches` | Takes `session`, `header`. |
| `sign_out` | Takes `session_id`, `user_id`. |
| `class Pending` |  |
| `password_step` | Takes `username`, `password`. |
| `new_recovery_codes` | Replace the user's recovery codes with ten new ones; returns them (only time they exist). |
| `totp_step` | Takes `pending_token`, `code`, `recovery_code`. |
| `class Enrolment` |  |
| `start_enrolment` | Create (or replace) the unconfirmed secret and describe it as a URI and a QR code. |
| `confirm_enrolment` | Takes `pending_token`, `code`. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- REST routers: `api/auth.py`
- services: [users](svc-users.md)

## Uses

[audit](svc-audit.md), [clock](svc-clock.md), [crypto](svc-crypto.md), [errors](svc-errors.md), [passwords](svc-passwords.md), [totp](svc-totp.md), [usernames](svc-usernames.md)

## Tests

- [`backend/tests/test_accounts.py`](../../backend/tests/test_accounts.py)
- [`backend/tests/test_signin.py`](../../backend/tests/test_signin.py)
- [`backend/tests/test_user_removal.py`](../../backend/tests/test_user_removal.py)
- [`backend/tests/test_users.py`](../../backend/tests/test_users.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [ADR-0003](../adr/0003-authenticate-with-sessions-and-personal-tokens.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
