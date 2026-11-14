---
title: "Tasks: TT-055"
summary: "The ordered build tasks of TT-055, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-055"]
aliases: ["TT-055"]
related: []
updated: 2026-11-07
---

# Tasks: TT-055

_Ordered; one red-green-refactor cycle each; one commit per task. Status: G3 approved (main session on the
maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend tests for `milestone` on the roadmap (seen failing), then the argument in the service, router and MCP; docs/mcp-tools.md | REQ-TT-055-02 | TEST-TT-055-02 | done |
| 2 | e2e for the board filter and the roadmap select (seen failing), then `Filters.milestone`, `FilterBar`, `Board`, roadmap page | REQ-TT-055-01, 03 | TEST-TT-055-01, 03, 04 | done |
| 3 | Docs (CLAUDE.md), verification, matrix | all | — | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-055-01 | `e2e/tests/milestone-filter.spec.ts` | REQ-TT-055-01 |
| TEST-TT-055-02 | `backend/tests/test_roadmap.py` | REQ-TT-055-02 |
| TEST-TT-055-03 | `e2e/tests/milestone-filter.spec.ts` | REQ-TT-055-03 |
| TEST-TT-055-04 | `e2e/tests/phone/board.spec.ts` | REQ-TT-055-01 |
