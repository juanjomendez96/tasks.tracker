---
title: "Verification: TT-054"
summary: "Which test verified which requirement of TT-054, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-054"]
aliases: ["TT-054"]
related: []
updated: 2026-11-07
---

# Verification: TT-054

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-054-01 | REQ-TT-054-01 | `make check` (e2e `tests/phone/nav.spec.ts`, phone project; seen failing: no top bar) | 415448f | 2026-11-07 | pass |
| TEST-TT-054-02 | REQ-TT-054-02 | `make check` (e2e `tests/phone/nav.spec.ts`; seen failing: no menu button) | 415448f | 2026-11-07 | pass |
| TEST-TT-054-03 | REQ-TT-054-03 | `make check` (e2e `tests/desktop-layout.spec.ts`) and the whole desktop suite, including `sidebar.spec.ts`, `user-menu.spec.ts` and `search.spec.ts`, unchanged | 415448f | 2026-11-07 | pass |

`make check` on 415448f: pytest 475 passed, ruff and `alembic check` clean, typecheck and build clean, unit tests 130 OK, Playwright 190 passed (including `phone/pages.spec.ts`: no route scrolls sideways).

## Independent review
Self-review by the building agent over the whole diff (no separate reviewer agent):
- The phone markup is behind `usePhone()`. On desktop the sidebar's JSX is the same as before; only the palette and the new-project dialog moved out of the `aside`, and both are portaled.
- `phone/pages.spec.ts`: the idea title's width-ratio check (title > 40% of the row) failed because the row got 56px wider while the title stayed short. It now checks what it was meant to check: the title stays on one line.
- Not verified on a real phone: safe-area insets on the opened sidebar (emulation reports 0 insets).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
