---
title: "services/passwords.py"
summary: "Argon2id password hashing."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-passwords", "passwords service"]
related: ["[[features/users-and-roles]]", "[[0005-adopt-argon2-pyotp-segno-and-cryptography]]", "[[svc-errors]]"]
source: ["backend/app/services/passwords.py"]
updated: 2026-11-14
---

# services/passwords.py

[Source](../../backend/app/services/passwords.py) · 40 lines

## Responsibility

Argon2id password hashing. Verification runs in a thread: it is deliberately slow.

## Key functions

| Name | What it does |
|---|---|
| `validate` | Takes `password`. |
| `hash_password` | Takes `password`. |
| `verify` | Takes `stored`, `password`. |
| `verify_dummy` | Spend the same time as a real check, so an unknown username is not faster to refuse. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- services: [auth](svc-auth.md), [users](svc-users.md)

## Uses

[errors](svc-errors.md)

## Tests

- [`backend/tests/test_accounts.py`](../../backend/tests/test_accounts.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [ADR-0005](../adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
