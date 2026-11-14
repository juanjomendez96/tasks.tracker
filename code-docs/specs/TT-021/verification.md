---
title: "Verification: TT-021"
summary: "Which test verified which requirement of TT-021, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-021"]
aliases: ["TT-021"]
related: []
updated: 2026-11-03
---

# Verification: TT-021

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-021-01 | REQ-TT-021-01 | `docker compose exec api pytest tests/test_forecast.py` | 85192bd | 2026-11-03 | pass |
| TEST-TT-021-02 | REQ-TT-021-02 | `docker compose exec api pytest tests/test_forecast.py` | 85192bd | 2026-11-03 | pass |
| TEST-TT-021-03 | REQ-TT-021-03 | `docker compose exec api pytest tests/test_forecast.py` | 5e35778 | 2026-11-03 | pass |
| TEST-TT-021-04 | REQ-TT-021-04 | `docker compose exec api pytest tests/test_forecast.py` | 85192bd | 2026-11-03 | pass |
| TEST-TT-021-05 | REQ-TT-021-05 | `docker compose exec api pytest tests/test_forecast.py` | 5e35778 | 2026-11-03 | pass |
| TEST-TT-021-06 | REQ-TT-021-06 | `docker compose exec api pytest tests/test_forecast.py` | 85192bd | 2026-11-03 | pass |
| TEST-TT-021-07 | REQ-TT-021-07 | `docker compose exec api pytest tests/test_forecast.py` | 85192bd | 2026-11-03 | pass |
| TEST-TT-021-08 | REQ-TT-021-08 | `docker compose exec api pytest tests/test_forecast.py` | 85192bd | 2026-11-03 | pass |
| TEST-TT-021-09 | REQ-TT-021-09 | `docker compose exec api pytest tests/test_forecast.py` | 85192bd | 2026-11-03 | pass |
| TEST-TT-021-10 | REQ-TT-021-10 | `pytest tests/test_forecast.py -k second` and `make e2e` (analytics.spec.ts timing test) | 4f7e43c | 2026-11-03 | pass |
| TEST-TT-021-11 | REQ-TT-021-11 | `make e2e` (tests/analytics-forecast.spec.ts), full suite twice | 52decd4 | 2026-11-03 | pass |

## Independent review
Self-review by the building agent:
- Each test with an id was seen failing for the missing behaviour before the code (missing module functions, unknown routes, no Forecast card), then passing.
- The timing guards of TEST-TT-021-10 (pytest on 1,000 tasks, and the Forecast card in the e2e timing test) were added after the code they time; the run-budget test of the same TEST id was seen failing first. Timings: API 0.10-0.18 s; Forecast card 166-232 ms after opening the Dates tab.
- Backend 294 passed; ruff, format and `alembic check` clean; stdlib unit tests 35 OK; `tsc` clean; Playwright 97/97 twice on the tt-021 stack.
- The e2e test of REQ-TT-021-11 stubs the forecast answer for the dated states, because tasks made through the API have no history on earlier days; the "too little history" state and the drill-down use the real API. The evidence screenshot `analytics-forecast` shows stubbed dates.

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
