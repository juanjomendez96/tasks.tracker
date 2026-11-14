---
title: "Tasks: TT-021"
summary: "The ordered build tasks of TT-021, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-021"]
aliases: ["TT-021"]
related: []
updated: 2026-11-03
---

# Tasks: TT-021

_Ordered; one red-green-refactor cycle and one commit each. Built after TT-017 (tabs, milestone rows). Status: all tasks done; G4 pending._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | `history` and `simulate` as pure functions with a seeded rng: history days, walk, percentiles, horizon, run budget | REQ-TT-021-02, REQ-TT-021-03, REQ-TT-021-05, REQ-TT-021-10 | TEST-TT-021-02, TEST-TT-021-03, TEST-TT-021-05, TEST-TT-021-10 | done |
| 2 | `forecast` service and route: targets, too little history, access | REQ-TT-021-01, REQ-TT-021-04, REQ-TT-021-09 | TEST-TT-021-01, TEST-TT-021-04, TEST-TT-021-09 | done |
| 3 | Milestone target and "how many by" | REQ-TT-021-06, REQ-TT-021-07 | TEST-TT-021-06, TEST-TT-021-07 | done |
| 4 | Drill-down KPIs `forecast_remaining`, `forecast_history` | REQ-TT-021-08 | TEST-TT-021-08 | done |
| 5 | Forecast card on the Dates tab, milestone column, URL keys | REQ-TT-021-11, REQ-TT-021-06 | TEST-TT-021-11 | done |
| 6 | Timing on the performance data set | REQ-TT-021-10 | TEST-TT-021-10 | done |
| 7 | Docs: README Analytics section, CLAUDE.md | all (documentation) | none (trace check) | done |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-021-01 | pytest | REQ-TT-021-01: dates and `remaining`; empty set |
| TEST-TT-021-02 | pytest | REQ-TT-021-02: 42 days, zeros, today excluded, first entries only, filters vs milestone |
| TEST-TT-021-03 | pytest | REQ-TT-021-03: seeded exact dates; hand-checkable case; same seed per day |
| TEST-TT-021-04 | pytest | REQ-TT-021-04 |
| TEST-TT-021-05 | pytest | REQ-TT-021-05 |
| TEST-TT-021-06 | pytest | REQ-TT-021-06: whole-project milestone set, late flag, "done" |
| TEST-TT-021-07 | pytest | REQ-TT-021-07: 15th percentile, cap, 422 for past dates |
| TEST-TT-021-08 | pytest | REQ-TT-021-08: list length = count |
| TEST-TT-021-09 | pytest | REQ-TT-021-09: editor 403, outsider 404, auditor as today |
| TEST-TT-021-10 | pytest + e2e | REQ-TT-021-10: run budget; Dates tab timing within 1 s |
| TEST-TT-021-11 | e2e | REQ-TT-021-11: card, URL keys, wording, screenshots |
