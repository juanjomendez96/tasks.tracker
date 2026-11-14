---
title: "ADR-0005: Adopt argon2-cffi, pyotp, segno and cryptography"
summary: "We will add four runtime dependencies, pinned exactly in backend/pyproject.toml (the project has no lock file):"
type: "adr"
status: "Proposed"
tags: ["adr", "decision"]
aliases: ["ADR-0005", "TT-007"]
related: []
updated: 2026-11-03
---

# ADR-0005: Adopt argon2-cffi, pyotp, segno and cryptography

- **Status:** Proposed
- **Date:** 2026-11-03
- **Change:** TT-007
- **Requirements:** REQ-TT-007-04, REQ-TT-007-06, REQ-TT-007-07, REQ-TT-007-17, REQ-TT-007-18, REQ-TT-007-19, REQ-TT-007-20, REQ-TT-007-24, REQ-TT-007-25
- **Risks:** RISK-TT-007-07, RISK-TT-007-15
- **Software items:** Backend API (class A), Database (class A, the encrypted columns); test dependencies (pyotp)
- **Supersedes:** N/A

_Save as `docs/adr/0005-adopt-argon2-pyotp-segno-and-cryptography.md`. Once Accepted, never edit this file except to set the status to
`Superseded by ADR-NNNN` or `Deprecated`; record a changed decision in a new ADR._

## Context
Sign-in needs three things the project did not have: a password hash, a one-time code check and a way
to show an enrolment QR code. TOTP secrets must be stored so that the server can read them back, which
means encryption at rest. Each of these is security code. Writing it ourselves would make us the
maintainers of that code, so we use established libraries and pin them exactly.

## Decision
We will add four runtime dependencies, pinned exactly in `backend/pyproject.toml` (the project has no
lock file):

| Library | Version | Licence | Used for |
|---|---|---|---|
| argon2-cffi | 25.1.0 | MIT | Argon2id hashes of passwords (and of the bootstrap password) |
| pyotp | 2.10.0 | MIT | RFC 6238 TOTP codes, with a one-step window; also used by the tests |
| segno | 1.6.6 | BSD-3-Clause | The enrolment QR code, as SVG for the page and as text for `make admin-qr` |
| cryptography | 50.0.2 | Apache-2.0 OR BSD-3-Clause | AES-GCM encryption of TOTP secrets with `TRACKER_SECRET_KEY` |

Each version was published on PyPI at least two weeks before the build. The check was made on
2026-11-02: argon2-cffi 25.1.0 on 2025-06-03, segno 1.6.6 on 2025-03-12, pyotp 2.10.0 on 2026-06-14
and cryptography 50.0.2 on 2026-09-30. The frontend adds no package. Browser code uses `node:crypto`
only in the end-to-end tests.

## Alternatives considered
- bcrypt for passwords: lower memory cost, and a 72-byte input limit.
- PBKDF2 for passwords: weaker against GPU-based guessing than Argon2id.
- Write TOTP ourselves: cryptographic code we would have to maintain and verify.
- An online QR service: sends the TOTP secret to a third party.
- A Pillow-based QR generator: a heavier dependency for one small image.
- Store TOTP secrets in plain text: fails REQ-TT-007-18.
- Derive the encryption key from the admin password: the stored secrets would change with every password change.

## Consequences
- Four third-party components join the SOUP list in `specs/TT-007/design.md`. Each has a licence that
  allows use in this project. The cryptography wheels bundle OpenSSL.
- Exact pins mean upgrades are deliberate. A security fix in one of them needs a new pin and a new
  release of this app.
- Losing `TRACKER_SECRET_KEY` makes every stored TOTP secret unreadable, so every user would have to
  enrol again. The key lives in `.env`, which is git-ignored, and is never in the repository.
- The advisory check for the chosen versions is not recorded in this ADR. It is an open item for the
  approver at G3, listed in `specs/TT-007/design.md` (SOUP table, "Known issues to check at G3").
- Verification: see `specs/TT-007/verification.md`.

## Architecture view
Not needed: the libraries are called from one service each (`services/passwords.py`, `services/totp.py`,
`services/crypto.py`), and the text above names them.
