---
title: "Tasks: TT-047"
summary: "The ordered build tasks of TT-047, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-047"]
aliases: ["TT-047"]
related: []
updated: 2026-11-07
---

# Tasks: TT-047

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-047): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Migration test (backfill, checksum, round trip) seen failing; then migration 0019 and the model column | REQ-TT-047-07 | TEST-TT-047-07 | done |
| 2 | Backend tests for default, rule, history, access flag, candidates and MCP seen failing; then `permissions.readers`, `ideas.py`, route, schemas, MCP arguments, coverage map | REQ-TT-047-01..06 | TEST-TT-047-01..06 | done |
| 3 | Playwright: new idea shows me as inventor in the dialog and on the list, change it in the dialog (evidence `idea-inventor`); then types, api, queries, IdeaDialog, Ideas | REQ-TT-047-08 | TEST-TT-047-08 | done |
| 4 | Docs (CLAUDE.md, data-model, mcp-tools); rehearsal of the backfill; `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-047-01 | `backend/tests/test_idea_inventor.py` | REQ-TT-047-01 |
| TEST-TT-047-02 | `backend/tests/test_idea_inventor.py` | REQ-TT-047-02 |
| TEST-TT-047-03 | `backend/tests/test_idea_inventor.py` | REQ-TT-047-03 |
| TEST-TT-047-04 | `backend/tests/test_idea_inventor.py` | REQ-TT-047-04 |
| TEST-TT-047-05 | `backend/tests/test_idea_inventor.py` | REQ-TT-047-05 |
| TEST-TT-047-06 | `backend/tests/test_idea_inventor.py` (MCP) | REQ-TT-047-06 |
| TEST-TT-047-07 | `backend/tests/test_migration.py` | REQ-TT-047-07 |
| TEST-TT-047-08 | `e2e/tests/idea-inventor.spec.ts` | REQ-TT-047-08 |
