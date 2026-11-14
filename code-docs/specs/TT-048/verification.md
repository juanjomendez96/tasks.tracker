---
title: "Verification: TT-048"
summary: "Which test verified which requirement of TT-048, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-048"]
aliases: ["TT-048"]
related: []
updated: 2026-11-07
---

# Verification: TT-048

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-048-01 | REQ-TT-048-01 | `make check` (backend `tests/test_signin.py`) | 5b29db5 | 2026-11-07 | pass |
| TEST-TT-048-02 | REQ-TT-048-02 | `make check` (e2e `tests/user-menu.spec.ts`); seen failing with the old cookie code of b91e71b (sign-in page after another stack's cookie) | 5b29db5 | 2026-11-07 | pass |
| TEST-TT-048-03 | REQ-TT-048-03 | `make check` (e2e `tests/user-menu.spec.ts`) | 5b29db5 | 2026-11-07 | pass |
| TEST-TT-048-04 | REQ-TT-048-04 | `make check` (e2e `tests/user-menu.spec.ts`, `tests/themes.spec.ts`; themes rerun 3 times after the test fix below) | 5b29db5 | 2026-11-07 | pass |
| TEST-TT-048-05 | REQ-TT-048-05 | `make check` (e2e `tests/user-menu.spec.ts`) | 5b29db5 | 2026-11-07 | pass |
| TEST-TT-048-06 | REQ-TT-048-06 | `make check` (e2e `tests/user-menu.spec.ts`) | 5b29db5 | 2026-11-07 | pass |

`make check` on 5b29db5 plus the docs: pytest 473 passed, ruff and `alembic check` clean, typecheck and build
clean, unit tests 124 OK, Playwright 166 passed and 1 failed: TT-040's "the choice survives a reload"
reloaded in the same instant as the mode click, which aborted the save (a test race, more likely now that
the theme is picked in a submenu). The test now waits for the save before the reload; `themes.spec.ts`
and `user-menu.spec.ts` then passed 3 runs in a row. The pre-push hook runs the whole suite again.

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent):
- The server still decides access to Users and Security events (403/redirect unchanged); the menu only
  hides the links (RISK-TT-048-03).
- The cookie tag is an HMAC of the key over a fixed label, cut to 32 bits (RISK-TT-048-02); flags,
  path and lifetime are unchanged (TEST-TT-007-08 still passes).
- No test names the literal cookie any more except the ones that set another stack's `tt_session`.

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
