---
title: "Tasks: TT-068"
summary: "The ordered build tasks of TT-068, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-068"]
aliases: ["TT-068"]
related: []
updated: 2026-11-07
---

# Tasks: TT-068

_Ordered; one commit per task (`fix(TT-068): ...`). Status: G3 approved (main session on the maintainer's
behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | Home tests updated for the new placement and new tests (reading order, side column holds only My projects, zero-week line) seen failing; then `Block` as a card, the cards under My tasks, the zero-week line | REQ-TT-068-01 to -03 | TEST-TT-068-01 to -03 | done |
| 2 | Folding tests (fold with count, Collapse all / Expand all, Show N more, reload, due-date defaults, tile opens groups, phone target) seen failing; then `groups.ts` and the folding in `MyTasks` | REQ-TT-068-04 to -06 | TEST-TT-068-04 to -06 | done |
| 3 | Docs (CLAUDE.md); evidence looked at; `make check`; verification and matrix | all | all | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-068-01 | `e2e/tests/home.spec.ts` | REQ-TT-068-01 |
| TEST-TT-068-02 | `e2e/tests/phone/home.spec.ts` | REQ-TT-068-02 |
| TEST-TT-068-03 | `e2e/tests/home.spec.ts` | REQ-TT-068-03 |
| TEST-TT-068-04 | `e2e/tests/home-groups.spec.ts`, `e2e/tests/phone/home.spec.ts` | REQ-TT-068-04 |
| TEST-TT-068-05 | `e2e/tests/home-groups.spec.ts` | REQ-TT-068-05 |
| TEST-TT-068-06 | `e2e/tests/home-groups.spec.ts` | REQ-TT-068-06 |
