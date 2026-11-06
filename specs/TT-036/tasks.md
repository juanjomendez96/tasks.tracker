# Tasks: TT-036

_Ordered; one red-green-refactor cycle each; one commit for the whole task (`fix(TT-036): ...`). Built
second, after TT-034, on stack `tt-033-035`. Status: draft for gate G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | pytest: editor, reviewer, auditor get 403 on People and on `person_done` (self, admin, claude); app auditor and outsider 404; application admin who is only an editor 403; seen failing (own row is served today). Then `_access` with `authorize(administer)`, own-row branch and `Forbidden` removed | REQ-TT-036-01 | TEST-TT-036-01 | todo |
| 2 | pytest: admin tests without `scope` (rows, order, drills, setting off = 404) and an assertion that `scope` is absent, seen failing. Then drop `scope` from `PeopleOut` and `types.ts`; remove `_context(admin=...)` | REQ-TT-036-02 | TEST-TT-036-02 | todo |
| 3 | pytest (MCP): `get_people` as an editor raises `ToolError`, as an admin returns rows; seen failing. Then the docstring | REQ-TT-036-04 | TEST-TT-036-04 | todo |
| 4 | Playwright: editor sees no Analytics link, direct URL shows the message, no tabs; admin still sees People; seen failing. Then `ProjectLayout`, `AnalyticsPage`, `PeopleTab` note; `evidence(page, "analytics-admins-only")` | REQ-TT-036-03 | TEST-TT-036-03 | todo |
| 5 | Docs: CLAUDE.md Analytics/People paragraph, `docs/mcp-tools.md` (two `get_people` rows), README if it mentions own rows | all (documentation) | `tests/test_docs_mcp_tools.py` still passes | todo |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-036-01 | `backend/tests/test_analytics_people.py` | REQ-TT-036-01 |
| TEST-TT-036-02 | `backend/tests/test_analytics_people.py` | REQ-TT-036-02 |
| TEST-TT-036-03 | `e2e/tests/analytics-people.spec.ts` | REQ-TT-036-03 |
| TEST-TT-036-04 | `backend/tests/test_analytics.py` (MCP block) or `test_analytics_people.py` | REQ-TT-036-04 |
