---
title: "Verification: TT-007"
summary: "Which test verified which requirement of TT-007, with commit, date and result."
type: "spec"
status: "draft"
tags: ["spec", "tt-007"]
aliases: ["TT-007"]
related: []
updated: 2026-11-03
---

# Verification: TT-007

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Runs on commit a15413d: backend pytest (172 passed), host unittest, Playwright (32 passed, run twice), ruff, tsc (frontend and e2e) and `alembic check` all clean, on the `tt-007` stack. TEST-TT-007-25 compares the printed QR with the one segno draws for the environment secret (no QR decoder library was added). Documentation checks (REQ-TT-007-13 and -47 in the docs) are left to the documentation change.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-007-01 | REQ-TT-007-01 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-02 | REQ-TT-007-02 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-03 | REQ-TT-007-03 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-04 | REQ-TT-007-04 | `make test` (pytest, real Postgres): test_accounts.py, test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-05 | REQ-TT-007-05 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-06 | REQ-TT-007-06 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-06 | REQ-TT-007-06 | `make e2e` (Playwright): sign-in.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-07 | REQ-TT-007-07 | `make test` (pytest, real Postgres): test_accounts.py, test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-08 | REQ-TT-007-08 | `make test` (pytest, real Postgres): test_accounts.py, test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-09 | REQ-TT-007-09 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-10 | REQ-TT-007-10 | `make test` (pytest, real Postgres): test_accounts.py, test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-11 | REQ-TT-007-11 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-12 | REQ-TT-007-12 | `make test` (pytest, real Postgres): test_users.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-13 | REQ-TT-007-13 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-14 | REQ-TT-007-14 | `make test` (pytest, real Postgres): test_users.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-15 | REQ-TT-007-15 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-16 | REQ-TT-007-16 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-17 | REQ-TT-007-17 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-17 | REQ-TT-007-17 | `make e2e` (Playwright): users.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-18 | REQ-TT-007-18 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-19 | REQ-TT-007-19 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-19 | REQ-TT-007-19 | `make e2e` (Playwright): sign-in.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-20 | REQ-TT-007-20 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-21 | REQ-TT-007-21 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-21 | REQ-TT-007-21 | `make e2e` (Playwright): users.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-22 | REQ-TT-007-22 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-23 | REQ-TT-007-23 | `make test` (pytest, real Postgres): test_users.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-24 | REQ-TT-007-24 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-25 | REQ-TT-007-25 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-26 | REQ-TT-007-26 | `make test` (pytest, real Postgres): test_users.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-27 | REQ-TT-007-27 | `make test` (pytest, real Postgres): test_users.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-28 | REQ-TT-007-28 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-29 | REQ-TT-007-29 | `make test` (pytest, real Postgres): test_users.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-30 | REQ-TT-007-30 | `make e2e` (Playwright): users.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-31 | REQ-TT-007-31 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-31 | REQ-TT-007-31 | `make e2e` (Playwright): members.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-32 | REQ-TT-007-32 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-33 | REQ-TT-007-33 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-34 | REQ-TT-007-34 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-35 | REQ-TT-007-35 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-35 | REQ-TT-007-35 | `make e2e` (Playwright): audit.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-36 | REQ-TT-007-36 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-37 | REQ-TT-007-37 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-37 | REQ-TT-007-37 | `make e2e` (Playwright): members.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-38 | REQ-TT-007-38 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-39 | REQ-TT-007-39 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-40 | REQ-TT-007-40 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-41 | REQ-TT-007-41 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-42 | REQ-TT-007-42 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-43 | REQ-TT-007-43 | `make test` (pytest, real Postgres): test_tokens.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-43 | REQ-TT-007-43 | `make e2e` (Playwright): tokens.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-44 | REQ-TT-007-44 | `make test` (pytest, real Postgres): test_tokens.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-44 | REQ-TT-007-44 | `make e2e` (Playwright): tokens.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-45 | REQ-TT-007-45 | `make test` (pytest, real Postgres): test_tokens.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-46 | REQ-TT-007-46 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-47 | REQ-TT-007-47 | `python3 -m unittest discover -s tests`: test_no_shared_token.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-48 | REQ-TT-007-48 | `make test` (pytest, real Postgres): test_permissions.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-49 | REQ-TT-007-49 | `make test` (pytest, real Postgres): test_audit.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-49 | REQ-TT-007-49 | `make e2e` (Playwright): audit.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-50 | REQ-TT-007-50 | `make test` (pytest, real Postgres): test_audit.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-51 | REQ-TT-007-51 | `make test` (pytest, real Postgres): test_audit.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-52 | REQ-TT-007-52 | `make test` (pytest, real Postgres): test_audit.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-52 | REQ-TT-007-52 | `make e2e` (Playwright): audit.spec.ts | a15413d | 2026-11-03 | pass |
| TEST-TT-007-53 | REQ-TT-007-53 | `make test` (pytest, real Postgres): test_audit.py, test_migration.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-54 | REQ-TT-007-54 | `make test` (pytest, real Postgres): test_signin.py | a15413d | 2026-11-03 | pass |
| TEST-TT-007-55 | REQ-TT-007-55 | `make test` (pytest, real Postgres): test_accounts.py | a15413d | 2026-11-03 | pass |

## Independent review
Not done: this build was made by one agent working alone. An independent review is open for the maintainer.

## Release review (G4)
- **Approved by (role):** to be filled in by a human
- **Signature / QMS record:** to be filled in by a human
