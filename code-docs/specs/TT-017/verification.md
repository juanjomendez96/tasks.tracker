---
title: "Verification: TT-017"
summary: "Which test verified which requirement of TT-017, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-017"]
aliases: ["TT-017"]
related: []
updated: 2026-11-03
---

# Verification: TT-017

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-017-01 | REQ-TT-017-01 | `make e2e` (tests/analytics-dates.spec.ts), full suite twice 95/95 | 42b57aa | 2026-11-03 | pass |
| TEST-TT-017-02 | REQ-TT-017-02 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | c763c56 | 2026-11-03 | pass |
| TEST-TT-017-03 | REQ-TT-017-03 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | 98e2f22 | 2026-11-03 | pass |
| TEST-TT-017-04 | REQ-TT-017-04 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | 2fae037 | 2026-11-03 | pass |
| TEST-TT-017-05 | REQ-TT-017-05 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | 98e2f22 | 2026-11-03 | pass |
| TEST-TT-017-06 | REQ-TT-017-06 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | 98e2f22 | 2026-11-03 | pass |
| TEST-TT-017-07 | REQ-TT-017-07 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | 95997ea | 2026-11-03 | pass |
| TEST-TT-017-08 | REQ-TT-017-08 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | 95997ea | 2026-11-03 | pass |
| TEST-TT-017-09 | REQ-TT-017-09 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | 95997ea | 2026-11-03 | pass |
| TEST-TT-017-10 | REQ-TT-017-10 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | 2fae037 | 2026-11-03 | pass |
| TEST-TT-017-11 | REQ-TT-017-11 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | ec1519c | 2026-11-03 | pass |
| TEST-TT-017-12 | REQ-TT-017-12 | `docker compose exec api pytest tests/test_analytics_dates.py` (full suite 278 passed) | ec1519c | 2026-11-03 | pass |
| TEST-TT-017-13 | REQ-TT-017-13 | `make e2e` (tests/analytics-dates.spec.ts), full suite twice 95/95 | 42b57aa | 2026-11-03 | pass |
| TEST-TT-017-14 | REQ-TT-017-14 | `make e2e` (tests/analytics.spec.ts timing test: Dates tab 66–68 ms on 1,000 tasks / 10,000 rows) | 42b57aa | 2026-11-03 | pass |

## Independent review
Self-review by the building agent: each backend test was seen failing on the missing field or drill kind, then passing; the two e2e tests failed on the missing tabs and tiles, then passed. The TT-009 test "clicking a bar lists the tasks of that week" failed once when the new charts were placed first (the Throughput chart moved below the fold); fixed by placing the new charts after the existing ones. Full backend suite 278 passed; ruff, format and `alembic check` clean; `tsc` clean; stdlib unit tests OK; full Playwright suite 95/95 twice on the tt-017 stack; analytics specs rerun 8/8 on the final commit. Overview tiles 270–323 ms and Dates tab 66–68 ms on 1,000 tasks / 10,000 activity rows.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
