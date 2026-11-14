---
title: "Verification: TT-010"
summary: "Which test verified which requirement of TT-010, with commit, date and result."
type: "spec"
status: "draft"
tags: ["spec", "tt-010"]
aliases: ["TT-010"]
related: []
updated: 2026-11-03
---

# Verification: TT-010

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Runs on commit 7450313 on the `tt-010` stack (UI :5178, API :8005, DB :5437): backend pytest (224 passed; 29 of them are the new TT-010 tests in test_start_date.py, test_milestones.py and test_roadmap.py, plus the migration test in test_migration.py), host unittest (35 passed), Playwright (56 passed, run twice in a row with the same result; 18 of them are in roadmap.spec.ts), ruff format and check, tsc (frontend and e2e) and `alembic check` ("No new upgrade operations detected") all clean. The migration (0011) was rehearsed on the dev database after a `pg_dump` (checksum of the tasks rows equal after upgrade, downgrade and upgrade) and by TEST-TT-010-32.

Drag spike (task 0), measured before the build in headless Chromium on the dev server with 500 custom-series bars on a 12,000 px canvas: a drag of a bar redraws one ghost rectangle per mouse move in 2.8 ms (median) and 5.6 ms (worst), whole-day snapping, both ends separately draggable. The code was thrown away. The same drag is measured again with 500 real tasks in the e2e test of REQ-TT-010-29 (under 33 ms per mouse move including the test's own overhead).

Measurements (REQ-TT-010-29, local Docker dev stack with the Vite dev server, not a production build): the backend test seeds 500 tasks and the API answers in well under 0.5 s; the Playwright test seeds 500 tasks through the API and measures the time from the click on the Roadmap tab to the 500 bars drawn (limit 2 s, passes; it includes loading the lazy ECharts chunk).

Deviations from the wording of the requirements, for the maintainer:
- REQ-TT-010-23 says an admin of project A gets 403 for project B. Under TT-007 a project the person is not a member of does not exist for them, so they get 404 (a member below admin gets 403), as TT-009 does for analytics.
- REQ-TT-010-11 reads "each open task that has a due date"; REQ-TT-010-12 also wants done tasks drawn faded. Both done and open dated tasks get a bar, and only those that overlap the window (scope.md, decisions).
- design.md named the dependency fields `from` and `to`; the API uses `from_id` and `to_id` (`from` is a Python keyword).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-010-01 | REQ-TT-010-01 | `make test` (pytest, real Postgres): test_start_date.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-02 | REQ-TT-010-02 | `make test` (pytest, real Postgres): test_start_date.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-03 | REQ-TT-010-03 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-04 | REQ-TT-010-04 | `make test` (pytest, real Postgres): test_start_date.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-04 | REQ-TT-010-04 | `make test` (pytest, real Postgres): test_milestones.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-05 | REQ-TT-010-05 | `make test` (pytest, real Postgres): test_milestones.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-05 | REQ-TT-010-05 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-06 | REQ-TT-010-06 | `make test` (pytest, real Postgres): test_milestones.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-07 | REQ-TT-010-07 | `make test` (pytest, real Postgres): test_milestones.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-08 | REQ-TT-010-08 | `make test` (pytest, real Postgres): test_milestones.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-09 | REQ-TT-010-09 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-10 | REQ-TT-010-10 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-11 | REQ-TT-010-11 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-12 | REQ-TT-010-12 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-13 | REQ-TT-010-13 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-14 | REQ-TT-010-14 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-15 | REQ-TT-010-14 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-16 | REQ-TT-010-15 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-17 | REQ-TT-010-16 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-18 | REQ-TT-010-17 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-19 | REQ-TT-010-18 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-20 | REQ-TT-010-19 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-21 | REQ-TT-010-20 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-22 | REQ-TT-010-21 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-23 | REQ-TT-010-22 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-24 | REQ-TT-010-23 | `make test` (pytest, real Postgres): test_milestones.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-24 | REQ-TT-010-23 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-24 | REQ-TT-010-23 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-25 | REQ-TT-010-24 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-26 | REQ-TT-010-25 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-27 | REQ-TT-010-26 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-27 | REQ-TT-010-26 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-28 | REQ-TT-010-27 | `make test` (pytest, real Postgres): test_start_date.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-28 | REQ-TT-010-27 | `make test` (pytest, real Postgres): test_milestones.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-29 | REQ-TT-010-28 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-30 | REQ-TT-010-29 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-30 | REQ-TT-010-29 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-31 | REQ-TT-010-30 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-32 | REQ-TT-010-31 | `make test` (pytest, real Postgres): test_migration.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-33 | REQ-TT-010-32 | `make test` (pytest, real Postgres): test_roadmap.py | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-34 | REQ-TT-010-33 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-35 | REQ-TT-010-15 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-36 | REQ-TT-010-16 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |
| TEST-TT-010-36 | REQ-TT-010-17 | `make e2e` (Playwright): roadmap.spec.ts | 7450313 | 2026-11-03 | pass |

## Independent review
Not done: no reviewer agent was run overnight. To review: `services/roadmap.py` (the window rule, the bar start clamp, the conflict rule and the quick-win order), the admin checks in `services/milestones.py` and the milestone branch of `tasks.update_task` (a change of milestone needs project admin, sending the same milestone again is not a change), and the pointer handling in `features/roadmap/Timeline.tsx`.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
