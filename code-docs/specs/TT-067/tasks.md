---
title: "Tasks: TT-067"
summary: "The ordered build tasks of TT-067, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-067"]
aliases: ["TT-067"]
related: []
updated: 2026-11-07
---

# Tasks: TT-067

_Ordered; one commit per task (`fix(TT-067): ...`). Status: G3 approved (main session on the maintainer's
behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend: full diff in one `rules_changed` row and its sentence; labels in `RULES`; the history route; enforcement tests for every server path | REQ-TT-067-05, -06, -10 | TEST-TT-067-05, -06, -08 | done |
| 2 | Frontend: the flip reproduced in e2e first; draft hook, save bar, summary dialog, leave guard, changed elsewhere, history, meaning, shortcut, skip warning; TT-056's editor test moved to Save | REQ-TT-067-01 to -04, -06 to -09, -11 | TEST-TT-067-01 to -04, -07, -09 | done |
| 3 | e2e: refused phone picker with the evidence rules (the drag and Home picker test went with task 2, in the same spec file) | REQ-TT-067-11 | TEST-TT-067-10 | done |
| 4 | Docs (CLAUDE.md, README); evidence looked at; `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-067-01 | `e2e/tests/column-rules.spec.ts` | REQ-TT-067-01 |
| TEST-TT-067-02 | `e2e/tests/column-rules.spec.ts` | REQ-TT-067-02 |
| TEST-TT-067-03 | `e2e/tests/column-rules.spec.ts` | REQ-TT-067-03 |
| TEST-TT-067-04 | `e2e/tests/column-rules.spec.ts` | REQ-TT-067-04, REQ-TT-067-06 |
| TEST-TT-067-05 | `backend/tests/test_column_rules.py` | REQ-TT-067-05 |
| TEST-TT-067-06 | `backend/tests/test_column_rules.py` | REQ-TT-067-06 |
| TEST-TT-067-07 | `e2e/tests/column-rules.spec.ts` | REQ-TT-067-07, REQ-TT-067-08, REQ-TT-067-09 |
| TEST-TT-067-08 | `backend/tests/test_column_rules.py` | REQ-TT-067-10 |
| TEST-TT-067-09 | `e2e/tests/column-rules.spec.ts` | REQ-TT-067-11 |
| TEST-TT-067-10 | `e2e/tests/phone/column-rules.spec.ts` | REQ-TT-067-11 |
