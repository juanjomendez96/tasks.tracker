# Tasks: TT-029

_Ordered; one red-green-refactor cycle and one commit each. Status: draft for gate G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend test for `status_color` / `status_rank`, seen failing; then the fields | REQ-TT-029-01 | TEST-TT-029-01 | done |
| 2 | e2e: bar colour by status (same priority, other columns; set column colour), seen failing; then `statusColor` | REQ-TT-029-02 | TEST-TT-029-02 | todo |
| 3 | e2e: hover box on a bar and on keyboard focus, seen failing; then the box | REQ-TT-029-03 | TEST-TT-029-03 | todo |
| 4 | e2e: legend, seen failing; then the legend | REQ-TT-029-04 | TEST-TT-029-04 | todo |
| 5 | e2e: the collapsed sidebar opens on hover and closes on leave, seen failing; then the peek | REQ-TT-029-05 | TEST-TT-029-05 | todo |
| 6 | Docs: README roadmap and sidebar, CLAUDE.md roadmap and sidebar lines | all (documentation) | none (trace check) | todo |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-029-01 | `backend/tests/test_roadmap.py` | REQ-TT-029-01 |
| TEST-TT-029-02 | `e2e/tests/roadmap-status.spec.ts` (bar fill read from the timeline's `data-colors`) | REQ-TT-029-02 |
| TEST-TT-029-03 | `e2e/tests/roadmap-status.spec.ts` | REQ-TT-029-03 |
| TEST-TT-029-04 | `e2e/tests/roadmap-status.spec.ts` | REQ-TT-029-04 |
| TEST-TT-029-05 | `e2e/tests/sidebar.spec.ts` | REQ-TT-029-05 |
