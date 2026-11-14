---
title: "Tasks: TT-058"
summary: "The ordered build tasks of TT-058, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-058"]
aliases: ["TT-058"]
related: []
updated: 2026-11-07
---

# Tasks: TT-058

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-058): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend tests for counts per role and filters, progress fields (REST and MCP), inventor filter, seen failing; then `_scoped`, `_progress`, `counts`, route, schemas, coverage entry | REQ-TT-058-04, 06, 11 | TEST-TT-058-04, 06, 11 | done |
| 2 | Unit test for badge contrast seen failing; then `status.tsx` tokens | REQ-TT-058-02 | TEST-TT-058-02 | done |
| 3 | Playwright for badges, menu, tabs, progress, Done, preview, empty states, inventor filter seen failing; then `Ideas.tsx`, `status.tsx`, `lib/markdown.ts`, `IdeaDialog` | REQ-TT-058-01, 03, 05, 07, 10, 11, 12 | TEST-TT-058-01, 03, 05, 07, 10, 11, 12 | done |
| 4 | Playwright for the board (drag, Make tasks, confirm) and the phone board seen failing; then `IdeasBoard.tsx`, `ColumnSwitcher` | REQ-TT-058-08, 09 | TEST-TT-058-08, 09 | done |
| 5 | Docs, `make check`, verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-058-04, 06, 11 | `backend/tests/test_idea_status.py` | REQ-TT-058-04, 06, 11 |
| TEST-TT-058-02 | `tests/test_idea_status_contrast.py` | REQ-TT-058-02 |
| TEST-TT-058-01, 03, 05, 07, 10, 11, 12 | `e2e/tests/idea-status.spec.ts` | REQ-TT-058-01, 03, 05, 07, 10, 11, 12 |
| TEST-TT-058-08 | `e2e/tests/idea-board.spec.ts` | REQ-TT-058-08 |
| TEST-TT-058-09 | `e2e/tests/phone/idea-board.spec.ts` | REQ-TT-058-09 |
