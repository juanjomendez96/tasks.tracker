---
title: "Verification: TT-059"
summary: "Which test verified which requirement of TT-059, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-059"]
aliases: ["TT-059"]
related: []
updated: 2026-11-07
---

# Verification: TT-059

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-059-01 | REQ-TT-059-01 | `make check` (backend `tests/test_notifications.py`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-02 | REQ-TT-059-02 | `make check` (backend `tests/test_notifications.py`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-03 | REQ-TT-059-03 | `make check` (backend `tests/test_notifications.py`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-04 | REQ-TT-059-04 | `make check` (backend `tests/test_notifications.py`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-05 | REQ-TT-059-05 | `make check` (backend `tests/test_notifications.py`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-06 | REQ-TT-059-06 | `make check` (backend `tests/test_notifications.py`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-07 | REQ-TT-059-07 | `make check` (backend `tests/test_notifications.py`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-08 | REQ-TT-059-08 | `make check` (backend `tests/test_notifications.py`, frozen clock) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-09 | REQ-TT-059-09 | `make check` (backend `tests/test_notifications.py`, MCP) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-10 | REQ-TT-059-10 | `make check` (backend `tests/test_notifications.py`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-11 | REQ-TT-059-11 | `make check` (e2e `tests/notifications.spec.ts`, `tests/phone/notifications.spec.ts`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-12 | REQ-TT-059-12 | `make check` (e2e `tests/notifications.spec.ts`) | 1db6193 | 2026-11-07 | pass |
| TEST-TT-059-13 | REQ-TT-059-13 | `make check` (backend `tests/test_migration.py`); `alembic check` clean | 1db6193 | 2026-11-07 | pass |

`make check` on 1db6193: pytest 513 passed, ruff and `alembic check` clean, typecheck and build clean, unit
tests 131 OK, Playwright 211 passed and 1 failed: `canvas.spec.ts` "roles" (TT-011), a test timeout while
it created four accounts under parallel load. It touches nothing of this change (canvas notes get no
picker, D4). Rerun on its own: passed (194 passed in that run).

## Seen failing first
- TEST-TT-059-13: no `notifications` table.
- TEST-TT-059-01, -04 to -10: no route, no tool, no rows (8 failed). TEST-TT-059-02 and -03 passed before
  the code: they assert that nothing is sent, which was true while nothing was ever sent. They have guarded
  the rule since the service exists.
- TEST-TT-059-11, -12: no bell and no picker (4 failed).

## Independent review
This is a self-review by the building agent over the whole diff. No separate reviewer agent was used.
- Every recipient goes through `permissions.readers()` and an enabled check, so personal projects are decided there only (ADR-0012). An unknown or outside name gets the same 201 and no row (RISK-TT-059-01).
- The list reads task access at read time through `permissions.visible_projects`. A lost task has no key, title, slugs or comment id in the JSON (RISK-TT-059-02).
- Every query and update filters on `Notification.user_id == principal.user_id` (RISK-TT-059-03).
- Per-user events skip the project check and match only the recipient's user id. The project set of a batch leaves them out (RISK-TT-059-04).
- Found while building:
  - Escape in the picker also closed the task dialog, because Radix listens on the document in the capture phase. The picker now takes Escape on the window first.
  - After a pick, a late `requestAnimationFrame` moved the caret back. It is now placed in a layout effect.

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
