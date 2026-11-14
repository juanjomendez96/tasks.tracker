---
title: "Verification: TT-023"
summary: "Which test verified which requirement of TT-023, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-023"]
aliases: ["TT-023"]
related: []
updated: 2026-11-03
---

# Verification: TT-023

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-023-01 | REQ-TT-023-01 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-02 | REQ-TT-023-02 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-03 | REQ-TT-023-03 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-04 | REQ-TT-023-04 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-05 | REQ-TT-023-05 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-06 | REQ-TT-023-06 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-07 | REQ-TT-023-07 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-08 | REQ-TT-023-08 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-09 | REQ-TT-023-09 | `npx playwright test tests/analytics-reports.spec.ts (full suite run twice)` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-10 | REQ-TT-023-10 | `npx playwright test tests/analytics-reports.spec.ts (full suite run twice)` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-11 | REQ-TT-023-11 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |
| TEST-TT-023-12 | REQ-TT-023-12 | `docker compose -p tt-023 exec -T api pytest -q tests/test_reports.py` | 26107e6 | 2026-11-03 | pass |

## What each test showed
- TEST-TT-023-01: manage schedules, deleting removes runs, paused schedules do not run
- TEST-TT-023-02: 8 routes × outsider 404, editor/reviewer/auditor 403
- TEST-TT-023-03: DST weeks Europe/Madrid, tick at due time, loop starts/stops < 1 s
- TEST-TT-023-04: unique (schedule, due_at); 3 concurrent ticks → 1 run
- TEST-TT-023-05: 3 missed weekly due times → 1 late run
- TEST-TT-023-06: snapshot == GET /analytics; CSV == download; failed run short reason
- TEST-TT-023-07: demoted and disabled owner → failed, paused
- TEST-TT-023-08: retention 3, fourth run removes the oldest
- TEST-TT-023-09: evidence reports-tab.png
- TEST-TT-023-10: stored 2 vs live 3; print media; evidence report-page.png
- TEST-TT-023-11: http, 127.0.0.1, 10.0.0.5, [::1], 169.254.169.254, localhost, private DNS refused; encrypted, masked; not in events
- TEST-TT-023-12: body keys, 5 numbers, link; no titles/usernames; HTTP 500 retried twice; refused at send

## Independent review
Not yet run.

## Full suites at 26107e6
- Backend: 301 passed; ruff clean; `alembic check` clean; `tsc -b` clean; release tooling 35 OK.
- e2e run 1: 99 passed, 1 failed (`roadmap.spec.ts` drag test, not touched by TT-023; passed alone on rerun: timing under parallel stacks). e2e run 2: 100 passed.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
