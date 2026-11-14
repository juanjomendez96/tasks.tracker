---
title: "Verification: TT-012"
summary: "Which test verified which requirement of TT-012, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-012"]
aliases: ["TT-012"]
related: []
updated: 2026-11-03
---

# Verification: TT-012

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-012-01 | REQ-TT-012-01 | `docker compose exec api pytest tests/test_user_removal.py` | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-02 | REQ-TT-012-02 | `docker compose exec api pytest tests/test_user_removal.py` | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-03 | REQ-TT-012-03 | `docker compose exec api pytest tests/test_user_removal.py` | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-04 | REQ-TT-012-04 | `docker compose exec api pytest tests/test_user_removal.py` | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-05 | REQ-TT-012-05 | `docker compose exec api pytest tests/test_user_removal.py` | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-06 | REQ-TT-012-06 | `docker compose exec api pytest tests/test_user_removal.py` | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-07 | REQ-TT-012-07 | `docker compose exec api pytest tests/test_user_removal.py` | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-15 | REQ-TT-012-15 | `docker compose exec api pytest tests/test_user_removal.py` | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-08 | REQ-TT-012-08 | `make e2e` (tests/user-access.spec.ts), full suite twice | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-09 | REQ-TT-012-09 | `make e2e` (tests/user-access.spec.ts), full suite twice | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-10 | REQ-TT-012-10 | `make e2e` (tests/user-access.spec.ts), full suite twice | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-11 | REQ-TT-012-11 | `make e2e` (tests/user-access.spec.ts), full suite twice | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-12 | REQ-TT-012-12 | `make e2e` (tests/user-access.spec.ts), full suite twice | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-13 | REQ-TT-012-13 | `make e2e` (tests/user-access.spec.ts), full suite twice | 78845c9 | 2026-11-03 | pass |
| TEST-TT-012-14 | REQ-TT-012-14 | `make e2e` (tests/user-access.spec.ts), full suite twice | 78845c9 | 2026-11-03 | pass |

## Independent review
Self-review against the requirements by the building agent (no separate reviewer agent was run):
- Every requirement has a test that was seen failing before the code, then passing.
- Server rules (REQ-02, 03, 15) are enforced in `services/users.py`; the UI only mirrors them (REQ-14).
- Full backend suite 270 passed; ruff, `alembic check` and `tsc` clean; full Playwright suite 76/76 twice on the tt-012 stack.
- Note: the canvas MCP test needs `E2E_API_URL` when the stack is not on port 8000 (existing behaviour, not changed here).

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
