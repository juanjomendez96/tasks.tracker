# Tasks: TT-014

_Ordered; one red-green-refactor cycle and one commit each. Built after TT-013 on its branch. Status: waiting for G1 and G2+G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | `canEdit` from the role; non-admins see no controls | REQ-TT-014-06 | TEST-TT-014-06 | todo |
| 2 | Add column after the last lane | REQ-TT-014-01 | TEST-TT-014-01 | todo |
| 3 | Rename in place | REQ-TT-014-02 | TEST-TT-014-02 | todo |
| 4 | Column menu: colour, WIP limit, done flag, move left/right | REQ-TT-014-03, REQ-TT-014-04 | TEST-TT-014-03, TEST-TT-014-04 | todo |
| 5 | Delete from the menu with the shared confirmation | REQ-TT-014-05 | TEST-TT-014-05 | todo |
| 6 | Live update check in a second browser | REQ-TT-014-07 | TEST-TT-014-07 | todo |
| 7 | Docs: README board section, CLAUDE.md | all (documentation) | none (trace check) | todo |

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
