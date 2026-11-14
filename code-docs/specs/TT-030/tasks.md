---
title: "Tasks: TT-030"
summary: "The ordered build tasks of TT-030, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-030"]
aliases: ["TT-030"]
related: []
updated: 2026-11-04
---

# Tasks: TT-030

_Ordered; one red-green-refactor cycle and one commit each. Status: built; G2+G3 approved (relayed). One PR (D3 as decided); the
slice column only groups the work._

| # | Slice | Task | Requirements | Tests | Status |
|---|---|---|---|---|---|
| 1 | all | Coverage test with `COVERED` and `EXCLUDED` (complete, no `PENDING`); docs test (every tool named in `docs/mcp-tools.md`), seen failing on a route or tool removed from the maps; then the maps | REQ-TT-030-57, 59 | TEST-TT-030-57, 59 | done |
| 2 | 1 | `due_date` on `create_task` / `update_task`, `parent` on `update_task` | REQ-TT-030-01, 02, 03 | TEST-TT-030-01, 02, 03 | done |
| 3 | 1 | `delete_task`, `get_task_history`, `list_task_sessions`, `delete_comment` | REQ-TT-030-04 to 07 | TEST-TT-030-04 to 07 | done |
| 4 | 1 | `get_idea`, `delete_idea`, `list_milestones`, `update_milestone`, `delete_milestone`; their docs | REQ-TT-030-08 to 12 | TEST-TT-030-08 to 12 | done |
| 5 | 2 | `list_projects(archived)`, `update_project` extra arguments, `get_project_activity`, `list_boards` without project | REQ-TT-030-13 to 16 | TEST-TT-030-13 to 16 | done |
| 6 | 2 | `update_board`, `reorder_boards`, `reorder_columns` | REQ-TT-030-17, 18, 19 | TEST-TT-030-17, 18, 19 | done |
| 7 | 2 | `fields.resolve`; `list_fields`, `update_field` | REQ-TT-030-20, 21 | TEST-TT-030-20, 21 | done |
| 8 | 2 | `list_views`, `create_view`, `update_view`, `delete_view`, `list_tags`, `clear_tag_color`; their docs | REQ-TT-030-22 to 27 | TEST-TT-030-22 to 27 | done |
| 9 | 3 | `get_canvas`, `delete_note`, note group tools, `note_to_task`, note comments; their docs | REQ-TT-030-28 to 35 | TEST-TT-030-28 to 35 | done |
| 10 | 4 | `get_flow`, `get_blockers`, `get_forecast`, `get_milestone_forecasts`, `get_people`, `get_kpi_tasks` | REQ-TT-030-36 to 41 | TEST-TT-030-36 to 41 | done |
| 11 | 4 | `export_analytics_csv` with its security event | REQ-TT-030-42 | TEST-TT-030-42 | done |
| 12 | 4 | Report tools; webhook masking test across every report tool; their docs | REQ-TT-030-43 to 50, 58 | TEST-TT-030-43 to 50, 58 | done |
| 13 | 5 | `list_sessions`, `get_session` | REQ-TT-030-51, 52 | TEST-TT-030-51, 52 | done |
| 14 | 5 | `delete_board`, `delete_column`, `delete_field` with `confirm`; no project delete tool | REQ-TT-030-53 to 56 | TEST-TT-030-53 to 56 | done |
| 15 | 5 | Docs: `docs/mcp-tools.md` roles table and "Deliberately not in MCP" (D1, D2, D5), CLAUDE.md destructive-change rule and MCP lines, server `instructions` | all (documentation) | none (trace check) | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-030-01 to 12 | `backend/tests/test_mcp_tasks.py` (new) | REQ-TT-030-01 to 12 |
| TEST-TT-030-13 to 27 | `backend/tests/test_mcp_structure.py` (new) | REQ-TT-030-13 to 27 |
| TEST-TT-030-28 to 35 | `backend/tests/test_mcp_canvas.py` (new) | REQ-TT-030-28 to 35 |
| TEST-TT-030-36 to 50, 58 | `backend/tests/test_mcp_analytics.py` (new) | REQ-TT-030-36 to 50, 58 |
| TEST-TT-030-51 to 56 | `backend/tests/test_mcp_sessions_deletes.py` (new) | REQ-TT-030-51 to 56 |
| TEST-TT-030-57 | `backend/tests/test_mcp_coverage.py` (new) | REQ-TT-030-57 |
| TEST-TT-030-59 | `tests/test_docs_mcp_tools.py` (new, stdlib) | REQ-TT-030-59 |

Each test docstring names its single TEST and REQ id (`"""TEST-TT-030-04 verifies REQ-TT-030-04."""`); a
requirement's success and refusal cases may be two test functions with the same ids. All backend tests,
against the real Postgres; no UI change, so no Playwright test or evidence.
