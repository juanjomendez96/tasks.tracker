---
title: "Tasks: TT-078"
summary: "The ordered build tasks of TT-078, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-078"]
aliases: ["TT-078"]
related: []
updated: 2026-11-23
---

# Tasks: TT-078

_Ordered. Status: G3 approved by the maintainer in advance ("go full automatic, it is a small change", 2026-11-23)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Browser tests renamed and extended (fail), then the labels in `UserMenu`, `CommandPalette`, `Users` | REQ-TT-078-01, REQ-TT-078-02 | TEST-TT-078-01, 02, 03 | done |
| 2 | The two sentences naming the page; CLAUDE.md, feature guides, module page | all | all | done |
| 3 | Verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-078-01 | `e2e/tests/user-menu.spec.ts` | REQ-TT-078-01 |
| TEST-TT-078-02 | `e2e/tests/search.spec.ts` | REQ-TT-078-01 |
| TEST-TT-078-03 | `e2e/tests/users.spec.ts` | REQ-TT-078-02 |
