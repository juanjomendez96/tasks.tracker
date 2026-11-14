---
title: "Tasks: TT-028"
summary: "The ordered build tasks of TT-028, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-028"]
aliases: ["TT-028"]
related: []
updated: 2026-11-03
---

# Tasks: TT-028

_Ordered; one red-green-refactor cycle and one commit each. Status: all tasks done; G4 pending._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | e2e: Days zoom (URL, scale, labels, close milestones apart), seen failing; then the zoom | REQ-TT-028-01 | TEST-TT-028-01 | done |
| 2 | e2e: drag a bar by one day at Days, seen failing; then green | REQ-TT-028-02 | TEST-TT-028-02 | done |
| 3 | `pixelRatioFor` checked from the page (Days over 24 months at ratio 2), seen failing; then used by Timeline | REQ-TT-028-03 | TEST-TT-028-03 | done |
| 4 | Docs: README roadmap zooms, CLAUDE.md roadmap line | all (documentation) | none (trace check) | done |

## Test plan (Playwright, `e2e/tests/roadmap-days.spec.ts`)
| Test | Verifies |
|---|---|
| TEST-TT-028-01 | REQ-TT-028-01 |
| TEST-TT-028-02 | REQ-TT-028-02 |
| TEST-TT-028-03 | REQ-TT-028-03 (the timeline's `data-pixel-ratio` at Days, 24 months, device scale factor 2) |
