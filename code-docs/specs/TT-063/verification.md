---
title: "Verification: TT-063"
summary: "Which test verified which requirement of TT-063, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-063"]
aliases: ["TT-063"]
related: []
updated: 2026-11-07
---

# Verification: TT-063

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-063-01 | REQ-TT-063-01 | `make check` (e2e `tests/idea-number.spec.ts`; evidence `idea-number`, `idea-number-board` looked at) | fd65835 | 2026-11-07 | pass |
| TEST-TT-063-02 | REQ-TT-063-02 | `make check` (e2e `tests/idea-number.spec.ts`) | fd65835 | 2026-11-07 | pass |
| TEST-TT-063-03 | REQ-TT-063-03 | `make check` (pytest `tests/test_search.py`) | fd65835 | 2026-11-07 | pass |
| TEST-TT-063-04 | REQ-TT-063-03 | `make check` (e2e `tests/idea-number.spec.ts`) | fd65835 | 2026-11-07 | pass |

`make check` on fd65835: pytest 520 passed, ruff and `alembic check` clean, typecheck and build clean, unit 136 OK,
Playwright 227 passed and 1 failed: `canvas.spec.ts` "roles … outsiders see no Canvas tab" timed out waiting for a
note's comments button under the full parallel suite; unrelated to this change (no canvas code touched), and
`canvas.spec.ts` alone passed 11/11 on the same commit. The pre-push hook reruns the whole suite.

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent).

## Release review (G4)
G4 approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
