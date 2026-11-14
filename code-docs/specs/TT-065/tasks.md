---
title: "Tasks: TT-065"
summary: "The ordered build tasks of TT-065, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-065"]
aliases: ["TT-065"]
related: []
updated: 2026-11-07
---

# Tasks: TT-065

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-065): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend tests for weeks, lead time, promoted ideas, open ideas, sessions, MCP seen failing; then `analytics.load`, `home` additions, `owner_only`, schemas | REQ-TT-065-01 to -06 | TEST-TT-065-01 to -06 | done |
| 2 | Playwright: blocks, drill-downs, idea link, empty states, phone (evidence) seen failing; then the UI | REQ-TT-065-07 to -09 | TEST-TT-065-07 to -09 | done |
| 3 | Docs (CLAUDE.md, README, mcp-tools); `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-065-01 | `backend/tests/test_home_blocks.py` | REQ-TT-065-01 |
| TEST-TT-065-02 | `backend/tests/test_home_blocks.py` | REQ-TT-065-02 |
| TEST-TT-065-03 | `backend/tests/test_home_blocks.py` | REQ-TT-065-03 |
| TEST-TT-065-04 | `backend/tests/test_home_blocks.py` | REQ-TT-065-04 |
| TEST-TT-065-05 | `backend/tests/test_home_blocks.py` | REQ-TT-065-05 |
| TEST-TT-065-06 | `backend/tests/test_home_blocks.py` (MCP) | REQ-TT-065-06 |
| TEST-TT-065-07 | `e2e/tests/home.spec.ts` | REQ-TT-065-07 |
| TEST-TT-065-08 | `e2e/tests/home.spec.ts` | REQ-TT-065-08 |
| TEST-TT-065-09 | `e2e/tests/phone/home.spec.ts` | REQ-TT-065-09 |
