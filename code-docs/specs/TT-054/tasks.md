---
title: "Tasks: TT-054"
summary: "The ordered build tasks of TT-054, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-054"]
aliases: ["TT-054"]
related: []
updated: 2026-11-07
---

# Tasks: TT-054

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-054): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Phone nav test and desktop guard (seen failing: rail, no top bar); then the top bar, phone drawer, `UserMenu` placement, frame | REQ-TT-054-01, 02, 03 | TEST-TT-054-01, 02, 03 | done |
| 2 | Docs (CLAUDE.md, README), verification, matrix | all | — | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-054-01 | `e2e/tests/phone/nav.spec.ts` | REQ-TT-054-01 |
| TEST-TT-054-02 | `e2e/tests/phone/nav.spec.ts` | REQ-TT-054-02 |
| TEST-TT-054-03 | `e2e/tests/desktop-layout.spec.ts` | REQ-TT-054-03 |
