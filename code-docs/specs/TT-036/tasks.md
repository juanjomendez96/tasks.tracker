---
title: "Tasks: TT-036"
summary: "The ordered build tasks of TT-036, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-036"]
aliases: ["TT-036"]
related: []
updated: 2026-11-06
---

# Tasks: TT-036

_Ordered; one red-green-refactor cycle each; one commit for the whole task (`fix(TT-036): ...`). Built
second, after TT-034, on stack `tt-033-035`. Status: G3 approved (relayed), amended for D1 (c)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | pytest: People role matrix (editor, reviewer, auditor: 404 on People and `person_done` for self, admin, claude; app auditor and outsider 404); seen failing. Then `people.py` through the helper, own-row branch removed | REQ-TT-036-01 | TEST-TT-036-01 | done |
| 2 | pytest: TT-009/018/019/021/022/023 role tests 403 → 404 (and the application admin who is only an editor); a non-admin settings change stays 403; seen failing. Then `admin_or_404` in `analytics._context` and `reports._admin_project` | REQ-TT-036-05 | TEST-TT-036-05 | done |
| 3 | pytest: admin tests without `scope` and `scope` absent; seen failing. Then drop `scope` from `PeopleOut` and `types.ts`; remove `_context(admin=...)` | REQ-TT-036-02 | TEST-TT-036-02 | done |
| 4 | pytest (MCP): every analytics and report tool as an editor raises `ToolError` "not found"; `get_people` as admin returns rows; seen failing. Then docstrings | REQ-TT-036-04 | TEST-TT-036-04 | done |
| 5 | Playwright: editor sees no Analytics link, direct URL shows the message, API 404; admin still sees People; `analytics.spec.ts` 404; seen failing. Then `ProjectLayout`, `AnalyticsPage`, `PeopleTab` note; `evidence(page, "analytics-admins-only")` | REQ-TT-036-03 | TEST-TT-036-03 | done |
| 6 | Docs: CLAUDE.md Analytics/People paragraph, `docs/mcp-tools.md`, README if it mentions own rows or 403 | all (documentation) | `tests/test_docs_mcp_tools.py` still passes | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-036-01 | `backend/tests/test_analytics_people.py` | REQ-TT-036-01 |
| TEST-TT-036-02 | `backend/tests/test_analytics_people.py` | REQ-TT-036-02 |
| TEST-TT-036-03 | `e2e/tests/analytics-people.spec.ts` | REQ-TT-036-03 |
| TEST-TT-036-04 | `backend/tests/test_mcp_analytics.py` | REQ-TT-036-04 |
| TEST-TT-036-05 | `backend/tests/test_analytics.py`, `test_analytics_flow.py`, `test_analytics_blockers.py`, `test_forecast.py`, `test_export.py`, `test_reports.py` | REQ-TT-036-05 |
