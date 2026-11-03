# Tasks: TT-018

_Ordered; one red-green-refactor cycle and one commit each. Backend tasks can start before TT-017 is merged; tasks 6–8 build on its tabs. Status: waiting for G1 and G2+G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Visits replay and time in column + waiting now, with drills | REQ-TT-018-01, REQ-TT-018-02, REQ-TT-018-03 | TEST-TT-018-01, TEST-TT-018-02, TEST-TT-018-03 | todo |
| 2 | Review column default and picker parameter; reviewed | REQ-TT-018-04, REQ-TT-018-05 | TEST-TT-018-04, TEST-TT-018-05 | todo |
| 3 | Sent back and rework rate | REQ-TT-018-06 | TEST-TT-018-06 | todo |
| 4 | Cumulative flow, scatter points, age buckets | REQ-TT-018-07, REQ-TT-018-08, REQ-TT-018-09 | TEST-TT-018-07, TEST-TT-018-08, TEST-TT-018-09 | todo |
| 5 | Flow endpoint, role checks, timing | REQ-TT-018-10, REQ-TT-018-11 | TEST-TT-018-10, TEST-TT-018-11 | todo |
| 6 | Flow tab: tiles, time-in-column bars, review picker, drills | REQ-TT-018-01 to REQ-TT-018-06 | TEST-TT-018-12 | todo |
| 7 | Flow tab charts: cumulative flow, scatter (ECharts modules), age | REQ-TT-018-07, REQ-TT-018-08, REQ-TT-018-09 | TEST-TT-018-13 | todo |
| 8 | Docs: README Analytics, CLAUDE.md analytics line | all (documentation) | none (trace check) | todo |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-018-01 | pytest | REQ-TT-018-01: visits summed per task; done-column time after first done not counted; deleted column listed last |
| TEST-TT-018-02 | pytest | REQ-TT-018-02: current visit from the last move in, or creation |
| TEST-TT-018-03 | pytest | REQ-TT-018-03: list length equals count, days per task |
| TEST-TT-018-04 | pytest | REQ-TT-018-04: default by name per board, none → no number, bad id → 422 |
| TEST-TT-018-05 | pytest | REQ-TT-018-05 |
| TEST-TT-018-06 | pytest | REQ-TT-018-06: same-board lower position only; cross-board and deleted columns ignored; zero done → no rate |
| TEST-TT-018-07 | pytest | REQ-TT-018-07: last point equals today's counts; deleted tasks left out; weekly points for 180/365 |
| TEST-TT-018-08 | pytest | REQ-TT-018-08: dots equal the cycle_time drill |
| TEST-TT-018-09 | pytest | REQ-TT-018-09: buckets add up to open count |
| TEST-TT-018-10 | pytest | REQ-TT-018-10: 404 non-member, 403 editor/reviewer/auditor |
| TEST-TT-018-11 | e2e | REQ-TT-018-11: timing on 1,000 tasks / 10,000 rows |
| TEST-TT-018-12 | e2e | REQ-TT-018-01 to 06 in the browser, with evidence |
| TEST-TT-018-13 | e2e | REQ-TT-018-07 to 09 charts drawn and clickable; reduced motion |
