---
title: "services/totp.py"
summary: "TOTP (RFC 6238) helpers"
type: "module"
tags: ["module", "backend", "service"]
aliases: ["svc-totp", "totp service"]
related: ["[[features/users-and-roles]]", "[[0005-adopt-argon2-pyotp-segno-and-cryptography]]"]
source: ["backend/app/services/totp.py"]
updated: 2026-11-14
---

# services/totp.py

[Source](../../backend/app/services/totp.py) · 47 lines

## Responsibility

TOTP (RFC 6238) helpers: the enrolment URI and its QR code, generated on this server.

## Key functions

| Name | What it does |
|---|---|
| `otpauth_uri` | Takes `username`, `secret`. |
| `qr_svg` | An inline SVG of the QR code (no image library, no third-party service). |
| `qr_terminal` | Takes `uri`. |
| `verify` | The 30 s time step `code` belongs to, or None. |

## Events and history

Publishes no SSE event of its own.

## Permissions

Makes no access decision of its own: the caller (another service) has already checked, or the data is not tied to a project.

## Used by

- services: [auth](svc-auth.md)

## Uses

No other service.

## Tests

- [`backend/tests/test_accounts.py`](../../backend/tests/test_accounts.py)
- [`backend/tests/test_signin.py`](../../backend/tests/test_signin.py)

## See also

- Feature guide: [users-and-roles](../features/users-and-roles.md)
- [ADR-0005](../adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md)
- [Architecture](../architecture.md) and the [REST reference](../api/rest.md)
