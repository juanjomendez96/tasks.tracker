# Tasks: TT-019

_Ordered; one red-green-refactor cycle and one commit each. Backend tasks can start before TT-017 is merged; task 5 builds on its tabs. Status: waiting for G1 and G2+G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Link replay and blocked intervals with every edge case | REQ-TT-019-01, REQ-TT-019-02 | TEST-TT-019-01, TEST-TT-019-02 | todo |
| 2 | Time spent blocked and its drill | REQ-TT-019-03, REQ-TT-019-06 | TEST-TT-019-03, TEST-TT-019-06 | todo |
| 3 | Blocked over time and top blockers, with drills | REQ-TT-019-04, REQ-TT-019-05, REQ-TT-019-06 | TEST-TT-019-04, TEST-TT-019-05 | todo |
| 4 | Blockers endpoint, role checks, timing | REQ-TT-019-07, REQ-TT-019-08 | TEST-TT-019-07, TEST-TT-019-08 | todo |
| 5 | Blockers tab: tiles, weekly line, top blockers table, drills | REQ-TT-019-03, REQ-TT-019-04, REQ-TT-019-05 | TEST-TT-019-09 | todo |
| 6 | Docs: README Analytics, CLAUDE.md analytics line | all (documentation) | none (trace check) | todo |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-019-01 | pytest | REQ-TT-019-01: blocker done then reopened; blocker deleted; link without history; unlink and relink; two overlapping blockers counted once |
| TEST-TT-019-02 | pytest | REQ-TT-019-02: blocker on another board / without the tag still counts |
| TEST-TT-019-03 | pytest | REQ-TT-019-03: median and share; empty sample |
| TEST-TT-019-04 | pytest | REQ-TT-019-04: last week equals the Blocked tile |
| TEST-TT-019-05 | pytest | REQ-TT-019-05: order by count then longest interval |
| TEST-TT-019-06 | pytest | REQ-TT-019-06: list lengths equal numbers for the three KPIs |
| TEST-TT-019-07 | pytest | REQ-TT-019-07: 404 non-member, 403 editor/reviewer/auditor |
| TEST-TT-019-08 | e2e | REQ-TT-019-08: timing on 1,000 tasks / 10,000 rows |
| TEST-TT-019-09 | e2e | REQ-TT-019-03 to 05 in the browser, with evidence |
