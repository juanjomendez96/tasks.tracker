---
title: "Tasks: TT-066"
summary: "The ordered build tasks of TT-066, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-066"]
aliases: ["TT-066"]
related: []
updated: 2026-11-07
---

# Tasks: TT-066

_Ordered; one commit per task (`fix(TT-066): ...`). Status: G3 approved (main session on the maintainer's
behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Home tests rewritten for the new markup and new tests (strip filter, Filters popover and count, side column width, phone strip) seen failing; then the layout, strip, My tasks rows, Filters popover, side column (with TT-065's blocks) | REQ-TT-066-01 to -04 | TEST-TT-066-01 to -04 | done |
| 2 | Docs (CLAUDE.md, README); evidence looked at; `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-066-01 | `e2e/tests/home.spec.ts` | REQ-TT-066-01 |
| TEST-TT-066-02 | `e2e/tests/home.spec.ts` | REQ-TT-066-02 |
| TEST-TT-066-03 | `e2e/tests/home.spec.ts` | REQ-TT-066-03 |
| TEST-TT-066-04 | `e2e/tests/phone/home.spec.ts` | REQ-TT-066-04 |
