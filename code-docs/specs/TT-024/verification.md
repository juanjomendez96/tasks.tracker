---
title: "Verification: TT-024"
summary: "Which test verified which requirement of TT-024, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-024"]
aliases: ["TT-024"]
related: []
updated: 2026-11-03
---

# Verification: TT-024

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-024-01 | REQ-TT-024-01 | `docker compose exec api pytest tests/test_analytics_people.py` | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-02 | REQ-TT-024-02 | `docker compose exec api pytest tests/test_analytics_people.py` | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-03 | REQ-TT-024-03 | `docker compose exec api pytest tests/test_analytics_people.py` | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-04 | REQ-TT-024-04 | `docker compose exec api pytest tests/test_analytics_people.py` | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-05 | REQ-TT-024-05 | `docker compose exec api pytest tests/test_analytics_people.py` | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-06 | REQ-TT-024-06 | `docker compose exec api pytest tests/test_analytics_people.py` | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-07 | REQ-TT-024-07 | `docker compose exec api pytest tests/test_analytics_people.py` | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-08 | REQ-TT-024-08 | `docker compose exec api pytest tests/test_analytics_people.py` | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-07 | REQ-TT-024-07 | `make e2e` (tests/analytics-people.spec.ts), full suite twice (100/100) | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-08 | REQ-TT-024-08 | `make e2e` (tests/analytics-people.spec.ts), full suite twice (100/100) | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-09 | REQ-TT-024-09 | `make e2e` (tests/analytics-people.spec.ts), full suite twice (100/100); tests/analytics.spec.ts (TT-009 access test, changed for P1) | 352e59c | 2026-11-03 | pass |
| TEST-TT-024-10 | REQ-TT-024-10 | `make e2e` (tests/analytics.spec.ts, 1,000 tasks: people API 215 ms, People tab 260 ms) | 352e59c | 2026-11-03 | pass |

## Independent review
Self-review by the building agent:
- All 8 backend tests were written first and seen failing for the missing behaviour (route absent, `people_metrics` missing), then passing. The three People e2e tests were seen failing (no People tab, no switch) before the UI.
- TEST-TT-024-10 extends the existing 1,000-task timing test; it was added after the tab existed, so it was not seen failing.
- Roles covered: admin (everyone), editor, reviewer and project auditor (own row, 403 for others and for Claude), application auditor and outsider (404), setting off (404 for admins and members).
- Full backend suite 296 passed; ruff, format, `alembic check`, `tsc` and the stdlib unit tests (35) clean; Playwright 100/100 twice on the tt-024 stack.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
