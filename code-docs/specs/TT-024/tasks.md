---
title: "Tasks: TT-024"
summary: "The ordered build tasks of TT-024, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-024"]
aliases: ["TT-024"]
related: []
updated: 2026-11-03
---

# Tasks: TT-024

_Ordered; one red-green-refactor cycle and one commit each. Built after TT-017 (tabs) and TT-018 (review column picker). Status: built (G1 and G2+G3 approved)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | `ProjectSettings.people_metrics` (default on) and the switch in project settings | REQ-TT-024-07 | TEST-TT-024-07 | done |
| 2 | `people.figures`: done, created, commented with the Claude attribution rule | REQ-TT-024-01 | TEST-TT-024-01 | done |
| 3 | Reviews passed / sent back | REQ-TT-024-02 | TEST-TT-024-02 | done |
| 4 | Lead, cycle and open created | REQ-TT-024-03 | TEST-TT-024-03 | done |
| 5 | Access rules and the route; ordering | REQ-TT-024-05, REQ-TT-024-06, REQ-TT-024-08 | TEST-TT-024-05, TEST-TT-024-06, TEST-TT-024-08 | done |
| 6 | Drill-down KPIs with the same rules | REQ-TT-024-04 | TEST-TT-024-04 | done |
| 7 | People tab, member access, no sorting; screenshots | REQ-TT-024-09, REQ-TT-024-08 | TEST-TT-024-09 | done |
| 8 | Timing on the performance data set | REQ-TT-024-10 | TEST-TT-024-10 | done |
| 9 | Docs: README (incl. the employee/DPIA note), CLAUDE.md | all (documentation) | none (trace check) | done |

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
