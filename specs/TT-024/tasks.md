# Tasks: TT-024

_Ordered; one red-green-refactor cycle and one commit each. Built after TT-017 (tabs) and TT-018 (review column picker). Status: waiting for G1 and G2+G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | `ProjectSettings.people_metrics` (default on) and the switch in project settings | REQ-TT-024-07 | TEST-TT-024-07 | todo |
| 2 | `people.figures`: done, created, commented with the Claude attribution rule | REQ-TT-024-01 | TEST-TT-024-01 | todo |
| 3 | Reviews passed / sent back | REQ-TT-024-02 | TEST-TT-024-02 | todo |
| 4 | Lead, cycle and open created | REQ-TT-024-03 | TEST-TT-024-03 | todo |
| 5 | Access rules and the route; ordering | REQ-TT-024-05, REQ-TT-024-06, REQ-TT-024-08 | TEST-TT-024-05, TEST-TT-024-06, TEST-TT-024-08 | todo |
| 6 | Drill-down KPIs with the same rules | REQ-TT-024-04 | TEST-TT-024-04 | todo |
| 7 | People tab, member access, no sorting; screenshots | REQ-TT-024-09, REQ-TT-024-08 | TEST-TT-024-09 | todo |
| 8 | Timing on the performance data set | REQ-TT-024-10 | TEST-TT-024-10 | todo |
| 9 | Docs: README (incl. the employee/DPIA note), CLAUDE.md | all (documentation) | none (trace check) | todo |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-024-01 | pytest | REQ-TT-024-01: counts, first done entry, Claude row and "+N via Claude" |
| TEST-TT-024-02 | pytest | REQ-TT-024-02: passed / sent back, default Review column, no review column |
| TEST-TT-024-03 | pytest | REQ-TT-024-03 |
| TEST-TT-024-04 | pytest | REQ-TT-024-04: list length = count; privacy on drill-downs |
| TEST-TT-024-05 | pytest | REQ-TT-024-05: admin sees everyone, disabled/removed marked |
| TEST-TT-024-06 | pytest | REQ-TT-024-06: editor, reviewer, project auditor own row only; 403 for others; app auditor and outsider 404 |
| TEST-TT-024-07 | pytest + e2e | REQ-TT-024-07: setting off → 404 for all, tab hidden; only admins change it |
| TEST-TT-024-08 | pytest + e2e | REQ-TT-024-08: username order; no sortable headers |
| TEST-TT-024-09 | e2e | REQ-TT-024-09: admin and editor views, privacy line, screenshots |
| TEST-TT-024-10 | e2e | REQ-TT-024-10: timing within 1 s |
