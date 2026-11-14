---
title: "Tasks: TT-048"
summary: "The ordered build tasks of TT-048, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-048"]
aliases: ["TT-048"]
related: []
updated: 2026-11-07
---

# Tasks: TT-048

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-048): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend test for per-stack cookie names seen failing; then `auth.py` names, tests use the constants | REQ-TT-048-01 | TEST-TT-048-01 | done |
| 2 | Playwright "no re-login" (menu items, back, reload, another stack's cookies) seen failing; passes with task 1 | REQ-TT-048-02 | TEST-TT-048-02 | done |
| 3 | Playwright per role, grouping, theme submenu, keyboard in the rail, active page (evidence) seen failing; then Sidebar, UserMenu, dropdown-menu sub, page heading; TT-040 and users tests follow | REQ-TT-048-03..06 | TEST-TT-048-03..06 | done |
| 4 | Docs (CLAUDE.md, README, architecture); `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-048-01 | `backend/tests/test_signin.py` | REQ-TT-048-01 |
| TEST-TT-048-02 | `e2e/tests/user-menu.spec.ts` | REQ-TT-048-02 |
| TEST-TT-048-03 | `e2e/tests/user-menu.spec.ts` | REQ-TT-048-03 |
| TEST-TT-048-04 | `e2e/tests/user-menu.spec.ts`, `e2e/tests/themes.spec.ts` | REQ-TT-048-04 |
| TEST-TT-048-05 | `e2e/tests/user-menu.spec.ts` | REQ-TT-048-05 |
| TEST-TT-048-06 | `e2e/tests/user-menu.spec.ts` | REQ-TT-048-06 |
