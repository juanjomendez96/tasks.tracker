---
title: "Tasks: TT-033"
summary: "The ordered build tasks of TT-033, each with its requirements and tests."
type: "spec"
status: "done"
tags: ["spec", "tt-033"]
aliases: ["TT-033"]
related: []
updated: 2026-11-06
---

# Tasks: TT-033

_Ordered; one red-green-refactor cycle each; one commit for the whole task (`fix(TT-033): ...`). Built
third, on stack `tt-033-035`. Status: G3 approved (relayed, 2026-11-06)._

| # | Task | Requirements | Tests | Status |
|---|---|---|---|---|
| 1 | e2e: with `navigator.clipboard` removed, Copy on a new token puts the token on the clipboard and leaves no text area; seen failing (today nothing is copied). Then `lib/clipboard.ts` and `CopyButton`, used in Tokens | REQ-TT-033-02 | TEST-TT-033-02 | done |
| 2 | e2e: both methods fail: message, focused field, whole value selected; seen failing. Then the failed state | REQ-TT-033-03 | TEST-TT-033-03 | done |
| 3 | e2e: Clipboard API path on Tokens shows "Copied" and reads back; seen failing on the missing "Copied" state change if already passing for the value (stated in verification) | REQ-TT-033-01 | TEST-TT-033-01 | done |
| 4 | e2e: recovery codes, task key, session id read back exactly; seen failing where today's code differs (session id with the clipboard removed throws). Then SignIn, TaskDialog, Sessions on `CopyButton` | REQ-TT-033-04 | TEST-TT-033-04 | done |
| 5 | e2e: New user and Reset password Copy, normal and fallback (in a dialog); seen failing (no button today). Then `Credentials`; `evidence(page, "copy-credentials")`, `evidence(page, "copy-failed")` | REQ-TT-033-05 | TEST-TT-033-05 | done |
| 6 | Docs: README LAN section (copy works over http), CLAUDE.md convention (copy through `CopyButton`) | all (documentation) | none (trace check) | done |

## Test plan
| Test | Where | Verifies |
|---|---|---|
| TEST-TT-033-01 | `e2e/tests/copy.spec.ts` | REQ-TT-033-01 |
| TEST-TT-033-02 | `e2e/tests/copy.spec.ts` | REQ-TT-033-02 |
| TEST-TT-033-03 | `e2e/tests/copy.spec.ts` | REQ-TT-033-03 |
| TEST-TT-033-04 | `e2e/tests/copy.spec.ts` (+ existing `sessions.spec.ts` resume command) | REQ-TT-033-04 |
| TEST-TT-033-05 | `e2e/tests/copy.spec.ts` | REQ-TT-033-05 |
