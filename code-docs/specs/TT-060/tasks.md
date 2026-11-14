---
title: "Tasks: TT-060"
summary: "The ordered build tasks of TT-060, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-060"]
aliases: ["TT-060"]
related: []
updated: 2026-11-07
---

# Tasks: TT-060

_Ordered; one red-green-refactor cycle each. Status: G3 approved (main session on the maintainer's behalf,
delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend tests for start order, ties and subtasks seen failing; Playwright first-row test seen failing; then `_by_start`; the old TEST-TT-010-11 expectation updated to the new order | REQ-TT-060-01..04 | TEST-TT-060-01..04 | done |
| 2 | CLAUDE.md roadmap bullet; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-060-01..03 | `backend/tests/test_roadmap_order.py` | REQ-TT-060-01..03 |
| TEST-TT-060-04 | `e2e/tests/roadmap-order.spec.ts` | REQ-TT-060-04 |
