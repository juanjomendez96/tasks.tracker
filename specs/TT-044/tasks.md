# Tasks: TT-044

_Ordered; one red-green-refactor cycle each; one commit for the task. Status: approved at G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Playwright test holding the board refetch (seen failing: one PATCH), then the `saved` ref in `saveWip`; evidence screenshot | REQ-TT-044-01 | TEST-TT-044-01 | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-044-01 | `e2e/tests/board-columns.spec.ts` | REQ-TT-044-01 |
