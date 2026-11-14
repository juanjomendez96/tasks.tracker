---
title: "Verification: TT-020"
summary: "Which test verified which requirement of TT-020, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-020"]
aliases: ["TT-020"]
related: []
updated: 2026-11-03
---

# Verification: TT-020

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-020-01 | REQ-TT-020-01 | `docker compose exec api pytest tests/test_analytics_boards.py` | 9277c4e | 2026-11-03 | pass |
| TEST-TT-020-02 | REQ-TT-020-02 | `docker compose exec api pytest tests/test_analytics_boards.py` | 9277c4e | 2026-11-03 | pass |
| TEST-TT-020-03 | REQ-TT-020-03 | `docker compose exec api pytest tests/test_analytics_boards.py` | 9277c4e | 2026-11-03 | pass |
| TEST-TT-020-04 | REQ-TT-020-04 | `make e2e` (tests/analytics-boards.spec.ts), full suite twice (99/99) | 9277c4e | 2026-11-03 | pass |
| TEST-TT-020-05 | REQ-TT-020-05 | `docker compose exec api pytest tests/test_analytics_boards.py` | 9277c4e | 2026-11-03 | pass |
| TEST-TT-020-06 | REQ-TT-020-06 | `make e2e` (tests/analytics-boards.spec.ts), full suite twice (99/99) | 9277c4e | 2026-11-03 | pass |
| TEST-TT-020-07 | REQ-TT-020-07 | `make e2e` (tests/analytics.spec.ts, 1,000 tasks, 10 boards: API 189 ms, tiles 330 ms, board table 333 ms) | 9277c4e | 2026-11-03 | pass |

## Independent review
Self-review by the building agent:
- TEST-TT-020-01 to 03 and 05 were seen failing for the missing behaviour (`boards` / `subtasks` absent), then passing; a first run of 01–03 failed on the test's own seeding (a task on a second board), fixed in the test.
- TEST-TT-020-04 and 06 were seen failing (no table), then passing. TEST-TT-020-07 extends the existing timing test; it passed on its first run, since the table comes with the same response as the tiles.
- Full backend suite 292 passed; ruff, format, `alembic check`, `tsc` and the stdlib unit tests clean; Playwright 99/99 twice on the tt-020 stack.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
