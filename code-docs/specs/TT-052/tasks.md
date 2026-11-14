---
title: "Tasks: TT-052"
summary: "The ordered build tasks of TT-052, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-052"]
aliases: ["TT-052"]
related: []
updated: 2026-11-07
---

# Tasks: TT-052

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-052): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Phone Playwright project and the audit (screenshots of every main route); spec | all | — | done |
| 2 | Page-frame test seen failing on Analytics; then tab row and tables scroll in their own box | REQ-TT-052-01 | TEST-TT-052-01 | done |
| 3 | Board tests (switcher, swipe, Move to) seen failing; then `usePhone`, lanes, switcher, sensors, card picker, column options on touch | REQ-TT-052-02, 03, 04 | TEST-TT-052-02, 03, 04 | done |
| 4 | Dialog test seen failing; then full-screen `xl` dialogs and the wrapping top bar | REQ-TT-052-05 | TEST-TT-052-05 | done |
| 5 | Header and filters tests seen failing; then compact header and the filters sheet | REQ-TT-052-06, 07 | TEST-TT-052-06, 07 | done |
| 6 | Ideas rows and roadmap rail tests seen failing; then the layout changes | REQ-TT-052-08 | TEST-TT-052-08 | done |
| 7 | Globals and core flows (input size, safe area, sign in, add task, add idea) seen failing where they can; then CSS and meta | REQ-TT-052-09 | TEST-TT-052-09 | done |
| 8 | Desktop guard test; docs (CLAUDE.md, README); `make check`; verification and matrix | REQ-TT-052-10 | TEST-TT-052-10 | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-052-01 | `e2e/tests/phone/pages.spec.ts` | REQ-TT-052-01 |
| TEST-TT-052-02 | `e2e/tests/phone/board.spec.ts` | REQ-TT-052-02 |
| TEST-TT-052-03 | `e2e/tests/phone/board.spec.ts` | REQ-TT-052-03 |
| TEST-TT-052-04 | `e2e/tests/phone/board.spec.ts` | REQ-TT-052-04 |
| TEST-TT-052-05 | `e2e/tests/phone/board.spec.ts` | REQ-TT-052-05 |
| TEST-TT-052-06 | `e2e/tests/phone/board.spec.ts` | REQ-TT-052-06 |
| TEST-TT-052-07 | `e2e/tests/phone/board.spec.ts` | REQ-TT-052-07 |
| TEST-TT-052-08 | `e2e/tests/phone/pages.spec.ts` | REQ-TT-052-08 |
| TEST-TT-052-09 | `e2e/tests/phone/flows.spec.ts` | REQ-TT-052-09 |
| TEST-TT-052-10 | `e2e/tests/desktop-layout.spec.ts` | REQ-TT-052-10 |
