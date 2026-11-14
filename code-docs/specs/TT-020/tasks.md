---
title: "Tasks: TT-020"
summary: "The ordered build tasks of TT-020, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-020"]
aliases: ["TT-020"]
related: []
updated: 2026-11-03
---

# Tasks: TT-020

_Ordered; one red-green-refactor cycle and one commit each. Built on TT-017 (tabs) and, for the rework column, after TT-018. Status: built._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | `board_rows`: per-board numbers from the shared item lists | REQ-TT-020-01, REQ-TT-020-02 | TEST-TT-020-01, TEST-TT-020-02 | done |
| 2 | Drill-down of table numbers via existing kinds with the board | REQ-TT-020-03 | TEST-TT-020-03 | done |
| 3 | Subtask progress items and drill kinds | REQ-TT-020-05 | TEST-TT-020-05 | done |
| 4 | Board table and subtask card on Overview; row click filters | REQ-TT-020-04, REQ-TT-020-06 | TEST-TT-020-04, TEST-TT-020-06 | done |
| 5 | Performance with 10 boards | REQ-TT-020-07 | TEST-TT-020-07 | done |
| 6 | Docs: README Analytics section | all (documentation) | none (trace check) | done |

## Test plan
| Test | Kind | Verifies |
|---|---|---|
| TEST-TT-020-01 | pytest | rows per board, order, zeros, tag and period, none with a board filter |
| TEST-TT-020-02 | pytest | row sums = project numbers |
| TEST-TT-020-03 | pytest | each table number = its drill-down length |
| TEST-TT-020-04 | e2e | row click sets `board=`, table hides |
| TEST-TT-020-05 | pytest | parents, fully done, share none without parents, ready to close, subtask on another board, deleted column |
| TEST-TT-020-06 | e2e | table and card shown, keyboard reachable |
| TEST-TT-020-07 | e2e | timing with 10 boards |
