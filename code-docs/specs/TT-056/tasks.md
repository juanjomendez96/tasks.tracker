---
title: "Tasks: TT-056"
summary: "The ordered build tasks of TT-056, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-056"]
aliases: ["TT-056"]
related: []
updated: 2026-11-07
---

# Tasks: TT-056

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-056): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend tests for storing, validating, recording and cleaning rules seen failing; then migration 0021, model, schemas, `column_rules.validate/set_rules/drop_column`, route, activity sentence, coverage entry | REQ-TT-056-01..03 | TEST-TT-056-01..03 | done |
| 2 | Backend tests for the check on every path, no override and each of the 19 rules (on and off) seen failing; then the `RULES` table, `check`, the calls in `create_task` and `move_task` | REQ-TT-056-04..24 | TEST-TT-056-04..24 | done |
| 3 | Backend tests for `refused` per viewer and MCP (rules in `get_board`, `ToolError`, no rules tool) seen failing; then `refusals` in `board_view`, docstrings, docs/mcp-tools.md | REQ-TT-056-25, 26 | TEST-TT-056-25, 26 | done |
| 4 | Playwright: rules editor (Settings and column options), a refused drag, the phone picker (evidence) seen failing; then `columnRules.ts`, `ColumnRules.tsx`, `Board`, `Lane`, `TaskCard`, `Settings`, `ColumnOptions`; id-match unit test | REQ-TT-056-27..29 | TEST-TT-056-27..29 | done |
| 5 | ADR-0014, docs (CLAUDE.md, README, data-model, mcp-tools); `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-056-01..03 | `backend/tests/test_column_rules.py` | REQ-TT-056-01..03 |
| TEST-TT-056-04..24 | `backend/tests/test_column_rules.py` | REQ-TT-056-04..24 (one test per rule, on and off) |
| TEST-TT-056-25 | `backend/tests/test_column_rules.py` | REQ-TT-056-25 |
| TEST-TT-056-26 | `backend/tests/test_column_rules.py` (MCP) | REQ-TT-056-26 |
| TEST-TT-056-27 | `e2e/tests/column-rules.spec.ts` | REQ-TT-056-27 |
| TEST-TT-056-28 | `e2e/tests/column-rules.spec.ts` | REQ-TT-056-28 |
| TEST-TT-056-29 | `e2e/tests/phone/column-rules.spec.ts` | REQ-TT-056-29 |
