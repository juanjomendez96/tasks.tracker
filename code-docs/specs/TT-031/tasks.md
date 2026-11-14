---
title: "Tasks: TT-031"
summary: "The ordered build tasks of TT-031, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-031"]
aliases: ["TT-031"]
related: []
updated: 2026-11-04
---

# Tasks: TT-031

_Ordered; one red-green-refactor cycle and one commit each. Status: draft for gate G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | e2e: seeded project with several boards; trigger shows the current board, "Boards" on Ideas; menu lists every board in order with the current one checked; seen failing. Then add the Radix package, `components/ui/dropdown-menu.tsx` and `BoardMenu` | REQ-TT-031-01, REQ-TT-031-02 | TEST-TT-031-01, TEST-TT-031-02 | done |
| 2 | e2e: picking a board changes the URL and the trigger, Back returns; seen failing. Then board items as router links | REQ-TT-031-03 | TEST-TT-031-03 | done |
| 3 | e2e: "New board" opens the dialog for an admin and is absent for an editor; seen failing. Then the menu item, the "+" button removed | REQ-TT-031-04 | TEST-TT-031-04 | done |
| 4 | e2e: Enter, arrows, Enter switches; Escape returns focus; seen failing (or passing with a stated reason if Radix already gives it after task 1) | REQ-TT-031-05 | TEST-TT-031-05 | done |
| 5 | e2e: ten boards, no sideways scroll and tabs in view at 1280 and 390 px; seen failing on the current header. Then the nav wraps; `evidence(page, "board-switcher")` with the menu open | REQ-TT-031-06 | TEST-TT-031-06 | done |
| 6 | Update the three e2e assertions on `navigation "Boards"` (D5); full `make e2e` | REQ-TT-031-01 | existing tests | done |
| 7 | ADR-0010 SOUP facts filled at build (lock file, `npm audit`, bundle size); README "Projects and boards" and the CLAUDE.md data-model line about the header | all (documentation) | none (trace check) | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-031-01 | `e2e/tests/board-switcher.spec.ts` | REQ-TT-031-01 |
| TEST-TT-031-02 | `e2e/tests/board-switcher.spec.ts` | REQ-TT-031-02 |
| TEST-TT-031-03 | `e2e/tests/board-switcher.spec.ts` | REQ-TT-031-03 |
| TEST-TT-031-04 | `e2e/tests/board-switcher.spec.ts` (editor via a second account, as in `analytics-people.spec.ts`) | REQ-TT-031-04 |
| TEST-TT-031-05 | `e2e/tests/board-switcher.spec.ts` | REQ-TT-031-05 |
| TEST-TT-031-06 | `e2e/tests/board-switcher.spec.ts` (viewport 1280 and 390) | REQ-TT-031-06 |
