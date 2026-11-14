---
title: "Verification: TT-055"
summary: "Which test verified which requirement of TT-055, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-055"]
aliases: ["TT-055"]
related: []
updated: 2026-11-07
---

# Verification: TT-055

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-055-01 | REQ-TT-055-01 | `make check` (e2e `tests/milestone-filter.spec.ts`; seen failing: no Milestone select) | 7664490 | 2026-11-07 | pass |
| TEST-TT-055-02 | REQ-TT-055-02 | `make check` (pytest `tests/test_roadmap.py::test_milestone_narrows_bars_and_unscheduled_tasks`; seen failing: filter ignored) | 7664490 | 2026-11-07 | pass |
| TEST-TT-055-03 | REQ-TT-055-03 | `make check` (e2e `tests/milestone-filter.spec.ts`; seen failing: no select) | 7664490 | 2026-11-07 | pass |
| TEST-TT-055-04 | REQ-TT-055-01 | `make check` (e2e `tests/phone/board.spec.ts`, phone project; seen failing: no select in the sheet) | 7664490 | 2026-11-07 | pass |

`make check` on 7664490 (plus the uncommitted docs, no code change): pytest 476 passed, ruff and `alembic check` clean, typecheck (frontend and e2e) and build clean, unit tests 130 OK, Playwright 202 passed.

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent).
- The first screenshot showed an active filter select with invisible text, an older bug of every select chip; fixed in the same task.
- Not verified: a non-admin on a board whose tasks carry no milestone sees only "Any" and "No milestone" (by design: they cannot list milestones).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
