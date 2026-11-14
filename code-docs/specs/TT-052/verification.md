---
title: "Verification: TT-052"
summary: "Which test verified which requirement of TT-052, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-052"]
aliases: ["TT-052"]
related: []
updated: 2026-11-07
---

# Verification: TT-052

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-052-01 | REQ-TT-052-01 | `make check` (e2e `tests/phone/pages.spec.ts`, phone project) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-02 | REQ-TT-052-02 | `make check` (e2e `tests/phone/board.spec.ts`) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-03 | REQ-TT-052-03 | `make check` (e2e `tests/phone/board.spec.ts`; seen failing with cards `touch-none`) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-04 | REQ-TT-052-04 | `make check` (e2e `tests/phone/board.spec.ts`) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-05 | REQ-TT-052-05 | `make check` (e2e `tests/phone/board.spec.ts`, task and idea dialogs) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-06 | REQ-TT-052-06 | `make check` (e2e `tests/phone/board.spec.ts`) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-07 | REQ-TT-052-07 | `make check` (e2e `tests/phone/board.spec.ts`) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-08 | REQ-TT-052-08 | `make check` (e2e `tests/phone/pages.spec.ts`) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-09 | REQ-TT-052-09 | `make check` (e2e `tests/phone/flows.spec.ts`) | 3212a40 | 2026-11-07 | pass |
| TEST-TT-052-10 | REQ-TT-052-10 | `make check` (e2e `tests/desktop-layout.spec.ts`, desktop project; seen failing at a 390px viewport) and the whole desktop suite unchanged | 3212a40 | 2026-11-07 | pass |

`make check` on 3212a40 (rebased on origin/main with TT-048 to TT-051): pytest 474 passed, ruff and `alembic check` clean, typecheck (frontend and e2e) and build clean, unit tests 130 OK, Playwright 184 passed (13 of them on the phone project).

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent):
- Every phone style is a `max-md:` variant. Phone markup (the switcher, the Move picker, the Filters sheet and the narrow rail) is behind `usePhone()` and absent on desktop (RISK-TT-052-01).
- Found after the rebase: with 16px fields, the Dates tab's forecast picker made the page wider than a phone. The page-frame test caught it, and 3212a40 fixes it.
- Not verified on a real phone: the on-screen keyboard over inline editors, and safe areas on a notched iPhone (emulation reports 0 insets).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
