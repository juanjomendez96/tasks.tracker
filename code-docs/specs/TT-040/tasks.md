---
title: "Tasks: TT-040"
summary: "The ordered build tasks of TT-040, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-040"]
aliases: ["TT-040"]
related: []
updated: 2026-11-07
---

# Tasks: TT-040

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-040): ...`). Status: approved at G2+G3._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend: `test_preferences.py` (defaults, merge, own account, 422, 401) seen failing; then migration 0017, `User.preferences`, `services/preferences.py`, `api/me.py`, MCP coverage entries | REQ-TT-040-05, 06, 07 | TEST-TT-040-05, 06, 07 | done |
| 2 | `tests/test_theme_contrast.py` seen failing (no new presets, no `lib/theme.ts`); then the five presets in `theme.css` and `lib/theme.ts` | REQ-TT-040-04 | TEST-TT-040-04 | done |
| 3 | `e2e/tests/themes.spec.ts` seen failing (no user menu); then `UserMenu.tsx`, `useTheme`, `main.tsx`, Sidebar cleanup, the old Sign out tests moved to the menu; evidence | REQ-TT-040-01, 02, 03, 08, 09 | TEST-TT-040-01, 02, 03, 08, 09 | done |
| 4 | Full `make check`; CLAUDE.md "Colours" and sidebar notes, docs; trace check and matrix | all | none (trace check) | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-040-01 | `e2e/tests/themes.spec.ts` | REQ-TT-040-01 |
| TEST-TT-040-02 | `e2e/tests/themes.spec.ts` | REQ-TT-040-02 |
| TEST-TT-040-03 | `e2e/tests/themes.spec.ts` | REQ-TT-040-03 |
| TEST-TT-040-04 | `tests/test_theme_contrast.py` | REQ-TT-040-04 |
| TEST-TT-040-05 | `backend/tests/test_preferences.py` | REQ-TT-040-05 |
| TEST-TT-040-06 | `backend/tests/test_preferences.py` | REQ-TT-040-06 |
| TEST-TT-040-07 | `backend/tests/test_preferences.py` (+ `test_permissions.py`, `test_mcp_coverage.py`) | REQ-TT-040-07 |
| TEST-TT-040-08 | `e2e/tests/themes.spec.ts` | REQ-TT-040-08 |
| TEST-TT-040-09 | `e2e/tests/themes.spec.ts` | REQ-TT-040-09 |
