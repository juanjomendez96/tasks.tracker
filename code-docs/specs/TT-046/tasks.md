---
title: "Tasks: TT-046"
summary: "The ordered build tasks of TT-046, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-046"]
aliases: ["TT-046"]
related: []
updated: 2026-11-07
---

# Tasks: TT-046

_Ordered; one red-green-refactor cycle each. Status: G3 approved by the main session on the maintainer's behalf (delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend: `GET /api/search`, `services/search.py`, schemas, visibility per role, matching, keys, ranking, rows; `key_condition` forms; MCP coverage reason | REQ-TT-046-01..05 | TEST-TT-046-01..05 | done |
| 2 | Index: model `Index`, `search_vector()` shared with `search_tasks`, migration 0020 | REQ-TT-046-06 | TEST-TT-046-06 | done |
| 3 | Palette: `CommandPalette.tsx`, `useSearch`, Recent, pages by role; Playwright with evidence; README, CLAUDE.md | REQ-TT-046-07..09 | TEST-TT-046-07..09 | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-046-01 | `backend/tests/test_search.py` | REQ-TT-046-01 |
| TEST-TT-046-02 | `backend/tests/test_search.py` | REQ-TT-046-02 |
| TEST-TT-046-03 | `backend/tests/test_search.py` | REQ-TT-046-03 |
| TEST-TT-046-04 | `backend/tests/test_search.py` | REQ-TT-046-04 |
| TEST-TT-046-05 | `backend/tests/test_search.py` | REQ-TT-046-05 |
| TEST-TT-046-06 | `backend/tests/test_search.py` | REQ-TT-046-06 |
| TEST-TT-046-07 | `e2e/tests/search.spec.ts` | REQ-TT-046-07 |
| TEST-TT-046-08 | `e2e/tests/search.spec.ts` | REQ-TT-046-08 |
| TEST-TT-046-09 | `e2e/tests/search.spec.ts` | REQ-TT-046-09 |
