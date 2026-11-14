---
title: "services/crypto.py"
summary: "Authenticated encryption (AES-GCM) for secrets kept in the database, and token hashing."
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-crypto", "crypto service"]
related: ["[[features/users-and-roles]]", "[[0005-adopt-argon2-pyotp-segno-and-cryptography]]"]
source: ["backend/app/services/crypto.py"]
updated: 2026-11-14
---

# services/crypto.py

[Source](../../backend/app/services/crypto.py) · 57 lines

## Responsibility

Authenticated encryption (AES-GCM) for secrets kept in the database, and token hashing.

## Key functions

| Name | What it does |
|---|---|
| `class SecretKeyError` | TRACKER_SECRET_KEY is missing or unusable. The message never contains the key. |
| `check_secret_key` | Raise SecretKeyError unless the key is usable; called at start-up. |
| `encrypt` | Takes `plain`. |
| `decrypt` | Takes `blob`. |
| `sha256` | Takes `value`. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- services: [auth](svc-auth.md), [reports](svc-reports.md), [tokens](svc-tokens.md), [users](svc-users.md)

## Uses

No other service.

## Tests

- [`backend/tests/test_accounts.py`](../../backend/tests/test_accounts.py)
- [`backend/tests/test_signin.py`](../../backend/tests/test_signin.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [ADR-0005](../adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
