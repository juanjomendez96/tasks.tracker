---
title: "Verification: TT-018"
summary: "Which test verified which requirement of TT-018, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-018"]
aliases: ["TT-018"]
related: []
updated: 2026-11-03
---

# Verification: TT-018

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-018-01 | REQ-TT-018-01 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-02 | REQ-TT-018-02 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-03 | REQ-TT-018-03 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-04 | REQ-TT-018-04 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-05 | REQ-TT-018-05 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-06 | REQ-TT-018-06 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-07 | REQ-TT-018-07 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-08 | REQ-TT-018-08 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-09 | REQ-TT-018-09 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-10 | REQ-TT-018-10 | `docker compose exec api pytest tests/test_analytics_flow.py` | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-11 | REQ-TT-018-11 | `make e2e` (tests/analytics.spec.ts, 1,000 tasks: flow API 172 ms, Flow tab 529 ms) | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-12 | REQ-TT-018-01 | `make e2e` (tests/analytics-flow.spec.ts), full suite twice (97/97) | 81c9310 | 2026-11-03 | pass |
| TEST-TT-018-13 | REQ-TT-018-07 | `make e2e` (tests/analytics-flow.spec.ts), full suite twice (97/97) | 81c9310 | 2026-11-03 | pass |

## Independent review
Self-review by the building agent:
- TEST-TT-018-01 to 09 and 12 to 13 were seen failing for the missing behaviour (route absent, fields missing, no Flow tab), then passing. TEST-TT-018-07 first failed on a wrong expectation in the test (two tasks were in Review that day, not one); the test was corrected, not the code.
- TEST-TT-018-10 (roles) passed from the start: the check comes from `_context`, which the flow endpoint used from task 1.
- Full backend suite 288 passed; ruff, format, `alembic check`, `tsc` and the stdlib unit tests clean; Playwright 97/97 twice on the tt-018 stack.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
