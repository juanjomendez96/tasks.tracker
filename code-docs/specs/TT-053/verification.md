---
title: "Verification: TT-053"
summary: "Which test verified which requirement of TT-053, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-053"]
aliases: ["TT-053"]
related: []
updated: 2026-11-07
---

# Verification: TT-053

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-053-01 | REQ-TT-053-01 | `make check` (e2e `tests/session-ended.spec.ts`; seen failing before: sign-in page not shown within 2 s) | 415448f | 2026-11-07 | pass |
| TEST-TT-053-02 | REQ-TT-053-02 | `make check` (e2e `tests/session-ended.spec.ts`) | 415448f | 2026-11-07 | pass |
| TEST-TT-053-03 | REQ-TT-053-03 | `make check` (pytest `tests/test_signin.py::test_me_tells_when_the_session_ends`; seen failing: KeyError) | 415448f | 2026-11-07 | pass |
| TEST-TT-053-04 | REQ-TT-053-03 | `make check` (e2e `tests/session-ended.spec.ts`; seen failing: no notice) | 415448f | 2026-11-07 | pass |

`make check` on 415448f: pytest 475 passed, ruff and `alembic check` clean, typecheck (frontend and e2e) and build clean, unit tests 130 OK, Playwright 190 passed.

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent):
- The first full run found a request that was always refused: `useKpis("")` asked `/api/projects//analytics` for non-admins and got a 401. The old retries pushed the sign-out 7 s later, after the test's checks; without them editors were signed out on the Analytics page. Fixed in 415448f (`enabled: !!project`). Every other 401 seen in the suite comes from an ended session.
- One flaky run of `animations.spec.ts` (a timing check under full load) passed on rerun and in the final `make check`; not related to this change.
- Not verified: the warning across a real 12-hour session (tested with a stubbed `/api/auth/me`); client clocks that drift from the server's move the warning by that drift.

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
