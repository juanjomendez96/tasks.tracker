---
title: "Verification: TT-009"
summary: "Which test verified which requirement of TT-009, with commit, date and result."
type: "spec"
status: "draft"
tags: ["spec", "tt-009"]
aliases: ["TT-009"]
related: []
updated: 2026-11-03
---

# Verification: TT-009

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Runs on commit 3bf9b08 on the `tt-009` stack (UI :5177, API :8004): backend pytest (194 passed, 22 of them in test_analytics.py), host unittest (35 passed, 3 in test_echarts_soup.py), Playwright (38 passed, run twice in a row after the last change), ruff format and check, tsc (frontend and e2e) and `alembic check` ("No new upgrade operations detected": no migration was added) all clean.

Measurements (REQ-TT-009-16, local Docker dev stack with the Vite dev server, not a production build): the backend test seeds 1,000 tasks and 10,000 activity rows and the request plus the seeding take about 0.23 s (limit 1 s); the Playwright test seeds 1,000 tasks and 9,000 moves through the API and measures 0.22 to 0.66 s from the click on the Analytics tab to the visible tiles (limit 1 s).

Code review check (REQ-TT-009-18): `grep` over `frontend/src/features/analytics` finds no KPI formula; the only arithmetic is the week-label date formatting and percentages are printed as sent (`wip.total` and `wip.over_limit_count` were added to the API so the page sums nothing). REQ-TT-009-19: `frontend/package.json` pins `"echarts": "6.1.0"` (released 2026-05-19, Apache-2.0); only `features/analytics/echarts.ts` imports from `echarts/core`, `echarts/charts`, `echarts/components` and `echarts/renderers`, checked automatically by TEST-TT-009-19. The ADR and the docs SOUP list are left to the documentation change.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-009-01 | REQ-TT-009-01 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-02 | REQ-TT-009-02 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-03 | REQ-TT-009-03 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-04 | REQ-TT-009-04 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-05 | REQ-TT-009-05 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-06 | REQ-TT-009-06 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-07 | REQ-TT-009-07 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-08 | REQ-TT-009-08 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-09 | REQ-TT-009-09 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-10 | REQ-TT-009-10 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-10 | REQ-TT-009-10 | `make e2e` (Playwright): analytics.spec.ts | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-11 | REQ-TT-009-11 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-11 | REQ-TT-009-11 | `make e2e` (Playwright): analytics.spec.ts | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-12 | REQ-TT-009-12 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-12 | REQ-TT-009-12 | `make e2e` (Playwright): analytics.spec.ts | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-13 | REQ-TT-009-13 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-14 | REQ-TT-009-14 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-15 | REQ-TT-009-15 | `make e2e` (Playwright): analytics.spec.ts | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-16 | REQ-TT-009-16 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-16 | REQ-TT-009-16 | `make e2e` (Playwright): analytics.spec.ts | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-17 | REQ-TT-009-17 | `make test` (pytest, real Postgres): test_analytics.py | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-18 | REQ-TT-009-18 | `make e2e` (Playwright): analytics.spec.ts | 3bf9b08 | 2026-11-03 | pass |
| TEST-TT-009-19 | REQ-TT-009-19 | `python3 -m unittest discover -s tests`: test_echarts_soup.py | 3bf9b08 | 2026-11-03 | pass |

## Independent review
Not done: no reviewer agent was run overnight. To review: `services/analytics.py` (the Item lists and the done-entry rule), the access check in `_context`, and one divergence from the wording of REQ-TT-009-12: an application admin who is not a member of the project gets 404, not 403, because under TT-007 the project does not exist for them (an application admin who is a non-admin member gets 403).

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
