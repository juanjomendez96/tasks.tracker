---
title: "Tasks: TT-057"
summary: "The ordered build tasks of TT-057, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-057"]
aliases: ["TT-057"]
related: []
updated: 2026-11-07
---

# Tasks: TT-057

_Ordered; one red-green-refactor cycle each; one commit per task. Status: G3 approved (main session on the
maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | e2e for the board, My work and roadmap task dialogs, Back, Close and a missing task (seen failing), then `useDialogParam` and the three pages | REQ-TT-057-01, 06, 07 | TEST-TT-057-01, 06, 07 | done |
| 2 | e2e for ideas (dialog, project picker, hidden idea) and Users (seen failing), then the pages | REQ-TT-057-02, 03, 06 | TEST-TT-057-02, 03, 06 | done |
| 3 | e2e for the canvas and the analytics drill-down (seen failing), then `canvas/position.ts`, `note`, `thread`, `drill` | REQ-TT-057-04, 05 | TEST-TT-057-04, 05 | done |
| 4 | Docs (CLAUDE.md "view state lives in the URL"), verification, matrix | all | — | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-057-01 | `e2e/tests/reload-state.spec.ts` | REQ-TT-057-01 |
| TEST-TT-057-02 | `e2e/tests/reload-state.spec.ts` | REQ-TT-057-02 |
| TEST-TT-057-03 | `e2e/tests/reload-state.spec.ts` | REQ-TT-057-03 |
| TEST-TT-057-04 | `e2e/tests/reload-state.spec.ts` | REQ-TT-057-04 |
| TEST-TT-057-05 | `e2e/tests/reload-state.spec.ts` | REQ-TT-057-05 |
| TEST-TT-057-06 | `e2e/tests/reload-state.spec.ts` | REQ-TT-057-06 |
| TEST-TT-057-07 | `e2e/tests/reload-state.spec.ts` | REQ-TT-057-07 |
