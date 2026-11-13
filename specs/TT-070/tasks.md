# Tasks: TT-070

_Ordered; one commit per task (`fix(TT-070): ...`). Status: G3 approved 2026-11-13._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Model, migration `0023`, `applies_to` on definitions (create, update, strip on narrow/delete, tasks see only theirs) | REQ-TT-070-01, -05 | TEST-TT-070-01, -05 | todo |
| 2 | Idea `fields`: validate, merge, clear, access, history row, returned by get/list | REQ-TT-070-02 to -04 | TEST-TT-070-02 to -04 | todo |
| 3 | Promotion copies shared values | REQ-TT-070-06 | TEST-TT-070-06 | todo |
| 4 | MCP tools and `docs/mcp-tools.md` | REQ-TT-070-07 | TEST-TT-070-07 | todo |
| 5 | Settings "Applies to" and the idea dialog's Details (shared `InlineField`, `useFields`) | REQ-TT-070-08, -09 | TEST-TT-070-08, -09 | todo |
| 6 | Docs (README, CLAUDE.md, `docs/data-model.md`), evidence, `make check`, verification and matrix | all | all | todo |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-070-01 | `backend/tests/test_idea_fields.py` | REQ-TT-070-01 |
| TEST-TT-070-02 | `backend/tests/test_idea_fields.py` | REQ-TT-070-02 |
| TEST-TT-070-03 | `backend/tests/test_idea_fields.py` | REQ-TT-070-03 |
| TEST-TT-070-04 | `backend/tests/test_idea_fields.py` | REQ-TT-070-04 |
| TEST-TT-070-05 | `backend/tests/test_idea_fields.py` | REQ-TT-070-05 |
| TEST-TT-070-06 | `backend/tests/test_idea_fields.py` | REQ-TT-070-06 |
| TEST-TT-070-07 | `backend/tests/test_mcp_idea_fields.py` | REQ-TT-070-07 |
| TEST-TT-070-08 | `e2e/tests/idea-fields.spec.ts` | REQ-TT-070-08 |
| TEST-TT-070-09 | `e2e/tests/idea-fields.spec.ts` | REQ-TT-070-09 |
