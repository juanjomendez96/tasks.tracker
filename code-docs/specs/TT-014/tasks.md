---
title: "Tasks: TT-014"
summary: "The ordered build tasks of TT-014, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-014"]
aliases: ["TT-014"]
related: []
updated: 2026-11-03
---

# Tasks: TT-014

_Ordered; one red-green-refactor cycle and one commit each. Built after TT-013 on its branch. Status: all tasks done; G4 pending._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | `canEdit` from the role; non-admins see no controls | REQ-TT-014-06 | TEST-TT-014-06 | done |
| 2 | Add column after the last lane | REQ-TT-014-01 | TEST-TT-014-01 | done |
| 3 | Rename in place | REQ-TT-014-02 | TEST-TT-014-02 | done |
| 4 | Column menu: colour, WIP limit, done flag, move left/right | REQ-TT-014-03, REQ-TT-014-04 | TEST-TT-014-03, TEST-TT-014-04 | done |
| 5 | Delete from the menu with the shared confirmation | REQ-TT-014-05 | TEST-TT-014-05 | done |
| 6 | Live update check in a second browser | REQ-TT-014-07 | TEST-TT-014-07 | done |
| 7 | Docs: README board section, CLAUDE.md | all (documentation) | none (trace check) | done |

## Test plan (Playwright, `e2e/tests/board-columns.spec.ts`)
| Test | Verifies |
|---|---|
| TEST-TT-014-01 | REQ-TT-014-01 |
| TEST-TT-014-02 | REQ-TT-014-02 |
| TEST-TT-014-03 | REQ-TT-014-03 (one PATCH per field) |
| TEST-TT-014-04 | REQ-TT-014-04 |
| TEST-TT-014-05 | REQ-TT-014-05 (cancel sends nothing; tasks moved) |
| TEST-TT-014-06 | REQ-TT-014-06 (editor context) |
| TEST-TT-014-07 | REQ-TT-014-07 (second browser context) |
