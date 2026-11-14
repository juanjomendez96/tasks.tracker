---
title: "Tasks: TT-064"
summary: "The ordered build tasks of TT-064, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-064"]
aliases: ["TT-064"]
related: []
updated: 2026-11-07
---

# Tasks: TT-064

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-064): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend tests for highlights, refusals, cards and roles, admin numbers, visits, changes, mentions, MCP seen failing; then `home.py`, `record_visit` in `board_view`, refusals in `my_work`, `activity_out`, schemas, route, MCP tool, coverage | REQ-TT-064-01, -02, -04 to -09 | TEST-TT-064-01, -02, -04 to -09 | done |
| 2 | Playwright: Home page, To do (My work's test moved), links, sidebar entry, ⌘K, `/me` redirect, empty state, phone (evidence) seen failing; then the UI, My work deleted | REQ-TT-064-03, -10 to -14 | TEST-TT-064-03, -10 to -14 | done |
| 3 | Docs (CLAUDE.md, README, data-model, mcp-tools); `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-064-01 | `backend/tests/test_home.py` | REQ-TT-064-01 |
| TEST-TT-064-02 | `backend/tests/test_home.py` | REQ-TT-064-02 |
| TEST-TT-064-03 | `e2e/tests/home.spec.ts` | REQ-TT-064-03 |
| TEST-TT-064-04 | `backend/tests/test_home.py` | REQ-TT-064-04 |
| TEST-TT-064-05 | `backend/tests/test_home.py` | REQ-TT-064-05 |
| TEST-TT-064-06 | `backend/tests/test_home.py` | REQ-TT-064-06 |
| TEST-TT-064-07 | `backend/tests/test_home.py` | REQ-TT-064-07 |
| TEST-TT-064-08 | `backend/tests/test_home.py` | REQ-TT-064-08 |
| TEST-TT-064-09 | `backend/tests/test_home.py` (MCP) | REQ-TT-064-09 |
| TEST-TT-064-10 | `e2e/tests/home.spec.ts` | REQ-TT-064-10 |
| TEST-TT-064-11 | `e2e/tests/home.spec.ts`, `e2e/tests/user-menu.spec.ts` | REQ-TT-064-11 |
| TEST-TT-064-12 | `e2e/tests/home.spec.ts` | REQ-TT-064-12 |
| TEST-TT-064-13 | `e2e/tests/phone/flows.spec.ts` | REQ-TT-064-13 |
| TEST-TT-064-14 | `e2e/tests/phone/home.spec.ts`, `e2e/tests/phone/pages.spec.ts` | REQ-TT-064-14 |
