---
title: "Verification: TT-066"
summary: "Which test verified which requirement of TT-066, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-066"]
aliases: ["TT-066"]
related: []
updated: 2026-11-07
---

# Verification: TT-066

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-066-01 | REQ-TT-066-01 | `make check` (e2e `tests/home.spec.ts`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-066-02 | REQ-TT-066-02 | `make check` (e2e `tests/home.spec.ts`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-066-03 | REQ-TT-066-03 | `make check` (e2e `tests/home.spec.ts`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-066-04 | REQ-TT-066-04 | `make check` (e2e `tests/phone/home.spec.ts`, `tests/phone/pages.spec.ts`) | 5172cbc | 2026-11-07 | pass |

`make check` on 5172cbc: pytest 534 passed, ruff and `alembic check` clean, typecheck and build clean, unit
tests 136 OK, Playwright 238 passed.

## Seen failing first
The rewritten Home tests were run against the TT-064 UI (the old `frontend/src` checked out over the new one): 8 of 9 failed. The regions were the old ones, and there was no Needs attention strip, no Filters button and no side column. The one that passed is the sidebar test, which this change does not touch.

## Visual check
`home-redesign`, `home-redesign-dark` and `phone-home-redesign` were looked at by the building agent. After the first look, the task key column no longer wraps and the phone greeting is smaller. Text stays `ink`/`ink-soft` on the existing tints, so the 8 themes keep their contrast tests (`test_theme_contrast.py`, `test_idea_status_contrast.py` are green). The main session looks at them again before merging.

## Independent review
Self-review by the building agent over the whole diff; no separate reviewer agent was used.
- My tasks keeps My work's logic: refusals on the picker, `?task=`, filters and Show in the URL, `/me` (RISK-TT-066-01).
- The strip is `overflow-x-auto` with `min-w` tiles, and the phone test scrolls it and checks the page stays at x = 0 (RISK-TT-066-03).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
