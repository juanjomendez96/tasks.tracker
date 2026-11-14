---
title: "Tasks: TT-013"
summary: "The ordered build tasks of TT-013, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-013"]
aliases: ["TT-013"]
related: []
updated: 2026-11-03
---

# Tasks: TT-013

_Ordered; one red-green-refactor cycle and one commit each. Status: all tasks done; G4 pending._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Collapse/expand button and the collapsed strip with name, count and marks; keyboard | REQ-TT-013-01, REQ-TT-013-02, REQ-TT-013-05 | TEST-TT-013-01, TEST-TT-013-02, TEST-TT-013-05 | done |
| 2 | Drop on a collapsed column | REQ-TT-013-03 | TEST-TT-013-03 | done |
| 3 | Remember per board in this browser; guarded storage | REQ-TT-013-04 | TEST-TT-013-04 | done |
| 4 | Docs: README board section, CLAUDE.md | all (documentation) | none (trace check) | done |

## Test plan (Playwright, `e2e/tests/columns.spec.ts`)
| Test | Verifies |
|---|---|
| TEST-TT-013-01 | REQ-TT-013-01: collapse hides cards, expand shows them; `aria-expanded` |
| TEST-TT-013-02 | REQ-TT-013-02: strip shows name, count, filtered count, over-limit warning |
| TEST-TT-013-03 | REQ-TT-013-03: drag a card onto the strip moves it (API) and the count rises |
| TEST-TT-013-04 | REQ-TT-013-04: reload keeps it, other board unaffected, other browser context expanded, no API request, broken storage value ignored |
| TEST-TT-013-05 | REQ-TT-013-05: keyboard toggle keeps focus; no animation under reduced motion |
