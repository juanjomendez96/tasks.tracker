---
title: "Tasks: TT-015"
summary: "The ordered build tasks of TT-015, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-015"]
aliases: ["TT-015"]
related: []
updated: 2026-11-03
---

# Tasks: TT-015

_Ordered; one red-green-refactor cycle and one commit each. Status: all tasks done; G4 pending._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Regression tests (two changes in one tick) on Roadmap, Analytics and Ideas, seen failing | REQ-TT-015-01 | TEST-TT-015-01 | done |
| 2 | `useSetSearchParam` and the three pages use it; existing URL tests still pass | REQ-TT-015-01, REQ-TT-015-02 | TEST-TT-015-01, TEST-TT-015-02 | done |
| 3 | Docs: CLAUDE.md convention line | all (documentation) | none (trace check) | done |

## Test plan (Playwright, `e2e/tests/url-filters.spec.ts`)
| Test | Verifies |
|---|---|
| TEST-TT-015-01 | REQ-TT-015-01 on each of the three pages |
| TEST-TT-015-02 | REQ-TT-015-02: the existing URL tests of roadmap, analytics and ideas, run unchanged |
