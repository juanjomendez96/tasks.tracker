---
title: "Verification: TT-057"
summary: "Which test verified which requirement of TT-057, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-057"]
aliases: ["TT-057"]
related: []
updated: 2026-11-07
---

# Verification: TT-057

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-057-01 | REQ-TT-057-01 | `make check` (e2e `tests/reload-state.spec.ts`) | 7664490 | 2026-11-07 | pass |
| TEST-TT-057-02 | REQ-TT-057-02 | `make check` (e2e `tests/reload-state.spec.ts`) | 7664490 | 2026-11-07 | pass |
| TEST-TT-057-03 | REQ-TT-057-03 | `make check` (e2e `tests/reload-state.spec.ts`) | 7664490 | 2026-11-07 | pass |
| TEST-TT-057-04 | REQ-TT-057-04 | `make check` (e2e `tests/reload-state.spec.ts`) | 7664490 | 2026-11-07 | pass |
| TEST-TT-057-05 | REQ-TT-057-05 | `make check` (e2e `tests/reload-state.spec.ts`) | 7664490 | 2026-11-07 | pass |
| TEST-TT-057-06 | REQ-TT-057-06 | `make check` (e2e `tests/reload-state.spec.ts`) | 7664490 | 2026-11-07 | pass |
| TEST-TT-057-07 | REQ-TT-057-07 | `make check` (e2e `tests/reload-state.spec.ts`) | 7664490 | 2026-11-07 | pass |

Seen failing before the change: TEST-01, 02, 03, 04, 05 and 07 (the parameter was not written, or the dialog was gone after the reload). TEST-06 for a task already passed on the old code (`?task=` was dropped then too) and stays as a guard; for ideas, users and notes it failed (the parameter stayed).

`make check` on 7664490 (plus the uncommitted docs, no code change): pytest 476 passed, ruff and `alembic check` clean, typecheck (frontend and e2e) and build clean, unit tests 130 OK, Playwright 202 passed.

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent).
- History: `close` goes back only when the current entry carries the `dialog` mark that `open` set; a link, or a dialog that came with the URL, closes by removing the parameter, so Close never leaves the app.
- `user-access.spec.ts` found that a controlled checkbox bound to the URL lags (React Router updates in a transition); fixed with an uncontrolled box keyed on the URL value.
- Not verified: Forward after Back (reopens the dialog, as the URL says); several tabs (the canvas position is last-write-wins per browser). Blockers rows and Flow chart dots still keep their dialog in React state (follow-up).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
