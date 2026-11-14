---
title: "Tasks: TT-041"
summary: "The ordered build tasks of TT-041, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-041"]
aliases: ["TT-041"]
related: []
updated: 2026-11-07
---

# Tasks: TT-041

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-041): ...`). Status: G3 approved
(main session on the maintainer's behalf, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Migration 0018 (0017 before the rebase onto TT-040) and models (`assignee_id`, `personal_owner_id`); backend tests for the personal project and its access rule per role and channel (REST, MCP, SSE, search, analytics, export, reports, members, access); then `permissions.py`, `projects.ensure_personal`, the switched-off paths, `reports._owner_may_run`, `people` 404 | REQ-TT-041-08..11 | TEST-TT-041-08..11 | done |
| 2 | Backend tests for the assignee (rule, history, access flag, candidates, MCP, search); then `tasks.py`, `links.annotate`, `boards.assignees`, MCP arguments | REQ-TT-041-01..05 | TEST-TT-041-01..05 | done |
| 3 | Backend tests for My work (REST and MCP); then `services/my_work.py`, `app/api/me.py`, `list_my_tasks`; MCP coverage map | REQ-TT-041-12, -13 | TEST-TT-041-12, -13 | done |
| 4 | Playwright: assignee picker, card badge, `assignee=me` filter with reload and saved view (evidence `assignee-picker`); then types, filters, FilterBar, TaskCard, TaskDialog | REQ-TT-041-06, -07 | TEST-TT-041-06, -07 | done |
| 5 | Playwright: sidebar entries, Personal board (evidence `personal-board`), My work grouping, due toggle, filters, dialog, column move, reviewer without picker, quick add (evidence `my-work`); then Sidebar, App routes, `features/me`, sse keys | REQ-TT-041-14, -15 | TEST-TT-041-14, -15 | done |
| 6 | Docs (CLAUDE.md, data-model, architecture, mcp-tools), ADR-0012, docs test; `make check`; verification and matrix | REQ-TT-041-16 | TEST-TT-041-16 | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-041-01 | `backend/tests/test_assignee.py` | REQ-TT-041-01 |
| TEST-TT-041-02 | `backend/tests/test_assignee.py` | REQ-TT-041-02 |
| TEST-TT-041-03 | `backend/tests/test_assignee.py` | REQ-TT-041-03 |
| TEST-TT-041-04 | `backend/tests/test_assignee.py` | REQ-TT-041-04 |
| TEST-TT-041-05 | `backend/tests/test_assignee.py` (MCP) | REQ-TT-041-05 |
| TEST-TT-041-06 | `e2e/tests/assignee.spec.ts` | REQ-TT-041-06 |
| TEST-TT-041-07 | `e2e/tests/assignee.spec.ts` | REQ-TT-041-07 |
| TEST-TT-041-08 | `backend/tests/test_personal_project.py` | REQ-TT-041-08 |
| TEST-TT-041-09 | `backend/tests/test_personal_project.py` (per role, REST and MCP) | REQ-TT-041-09 |
| TEST-TT-041-10 | `backend/tests/test_personal_project.py` (SSE filter) | REQ-TT-041-10 |
| TEST-TT-041-11 | `backend/tests/test_personal_project.py` | REQ-TT-041-11 |
| TEST-TT-041-12 | `backend/tests/test_my_work.py` | REQ-TT-041-12 |
| TEST-TT-041-13 | `backend/tests/test_my_work.py` (MCP) | REQ-TT-041-13 |
| TEST-TT-041-14 | `e2e/tests/my-work.spec.ts` | REQ-TT-041-14 |
| TEST-TT-041-15 | `e2e/tests/my-work.spec.ts` | REQ-TT-041-15 |
| TEST-TT-041-16 | `tests/test_docs_personal.py` (+ `tests/test_docs_mcp_tools.py`) | REQ-TT-041-16 |
