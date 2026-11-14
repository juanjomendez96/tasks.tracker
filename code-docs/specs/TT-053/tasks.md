---
title: "Tasks: TT-053"
summary: "The ordered build tasks of TT-053, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-053"]
aliases: ["TT-053"]
related: []
updated: 2026-11-07
---

# Tasks: TT-053

_Ordered; one red-green-refactor cycle each; one commit per task (`fix(TT-053): ...`). Status: G3 approved
(main session on the maintainer's behalf, delegation, 2026-11-07)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | e2e: an ended session goes to sign-in at once with the notice (seen failing: retries, no notice); then `retry`, `sessionEnded`, notice | REQ-TT-053-01, 02 | TEST-TT-053-01, 02 | done |
| 2 | Backend test for `session_expires_at` (seen failing), then the field; e2e for the warning (seen failing), then `SessionWarning` | REQ-TT-053-03 | TEST-TT-053-03, 04 | done |
| 3 | Docs (CLAUDE.md), verification, matrix | all | — | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-053-01 | `e2e/tests/session-ended.spec.ts` | REQ-TT-053-01 |
| TEST-TT-053-02 | `e2e/tests/session-ended.spec.ts` | REQ-TT-053-02 |
| TEST-TT-053-03 | `backend/tests/test_signin.py` | REQ-TT-053-03 |
| TEST-TT-053-04 | `e2e/tests/session-ended.spec.ts` | REQ-TT-053-03 |
