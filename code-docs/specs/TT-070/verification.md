---
title: "Verification: TT-070"
summary: "Which test verified which requirement of TT-070, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-070"]
aliases: ["TT-070"]
related: []
updated: 2026-11-13
---

# Verification: TT-070

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-070-01 | REQ-TT-070-01 | `make check` (`backend/tests/test_idea_fields.py`) | 521144c | 2026-11-13 | pass |
| TEST-TT-070-02 | REQ-TT-070-02 | `make check` (`backend/tests/test_idea_fields.py`) | 521144c | 2026-11-13 | pass |
| TEST-TT-070-03 | REQ-TT-070-03 | `make check` (`backend/tests/test_idea_fields.py`) | 521144c | 2026-11-13 | pass |
| TEST-TT-070-04 | REQ-TT-070-04 | `make check` (`backend/tests/test_idea_fields.py`) | 521144c | 2026-11-13 | pass |
| TEST-TT-070-05 | REQ-TT-070-05 | `make check` (`backend/tests/test_idea_fields.py`) | 521144c | 2026-11-13 | pass |
| TEST-TT-070-06 | REQ-TT-070-06 | `make check` (`backend/tests/test_idea_fields.py`) | 521144c | 2026-11-13 | pass |
| TEST-TT-070-07 | REQ-TT-070-07 | `make check` (`backend/tests/test_mcp_idea_fields.py`) | 521144c | 2026-11-13 | pass |
| TEST-TT-070-08 | REQ-TT-070-08 | `make check` (e2e `tests/idea-fields.spec.ts`) | 521144c | 2026-11-13 | pass |
| TEST-TT-070-09 | REQ-TT-070-09 | `make check` (e2e `tests/idea-fields.spec.ts`) | 521144c | 2026-11-13 | pass |

`make check` on 521144c: pytest 544 passed (549 after the review gaps, run on the next commit), ruff, `alembic check`, typecheck and build clean, unit tests 138 OK,
Playwright 251 passed.

## Seen failing first
The backend tests were run before any production code: `test_a_definition_applies_to_tasks_by_default` failed
(`applies_to` ignored), and the MCP test failed at its first `applies_to` assertion. The e2e test was written
after the backend and frontend code, so its red run was not seen; it failed for test-side reasons first (a
wrapping label's accessible name, a duplicated "Details" heading, no focus in the field editor), the last of
which was a real gap fixed in `InlineField` (the editor now focuses its input on open).

## Visual check
The building agent looked at `idea-fields-settings` and `idea-fields-dialog`.

## Not verified
Phone layout of the new Details section and the Settings row (it reuses the existing rail and row markup; the
phone page-frame tests pass); upgrade of a populated production database (the migration only adds columns with
server defaults).

## Independent review
Self-review by the building agent over the whole diff; no separate reviewer agent was used.
