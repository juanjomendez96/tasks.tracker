---
title: "Tasks: TT-063"
summary: "The ordered build tasks of TT-063, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-063"]
aliases: ["TT-063"]
related: []
updated: 2026-11-07
---

# Tasks: TT-063

_Ordered. Status: G3 approved (main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Backend search tests (fail), then `_idea_id` in `search.py` | REQ-TT-063-03 | TEST-TT-063-03 | done |
| 2 | Playwright tests (fail), then `IdeaNumber`, dialog fact, task dialog link, palette row | REQ-TT-063-01..03 | TEST-TT-063-01, 02, 04 | done |
| 3 | CLAUDE.md; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-063-01 | `e2e/tests/idea-number.spec.ts` | REQ-TT-063-01 |
| TEST-TT-063-02 | `e2e/tests/idea-number.spec.ts` | REQ-TT-063-02 |
| TEST-TT-063-03 | `tests/test_search.py` | REQ-TT-063-03 |
| TEST-TT-063-04 | `e2e/tests/idea-number.spec.ts` | REQ-TT-063-03 |
