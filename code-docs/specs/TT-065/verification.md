---
title: "Verification: TT-065"
summary: "Which test verified which requirement of TT-065, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-065"]
aliases: ["TT-065"]
related: []
updated: 2026-11-07
---

# Verification: TT-065

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-065-01 | REQ-TT-065-01 | `make check` (backend `tests/test_home_blocks.py`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-065-02 | REQ-TT-065-02 | `make check` (backend `tests/test_home_blocks.py`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-065-03 | REQ-TT-065-03 | `make check` (backend `tests/test_home_blocks.py`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-065-04 | REQ-TT-065-04 | `make check` (backend `tests/test_home_blocks.py`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-065-05 | REQ-TT-065-05 | `make check` (backend `tests/test_home_blocks.py`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-065-06 | REQ-TT-065-06 | `make check` (backend `tests/test_home_blocks.py`, MCP) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-065-07 | REQ-TT-065-07 | `make check` (e2e `tests/home.spec.ts`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-065-08 | REQ-TT-065-08 | `make check` (e2e `tests/home.spec.ts`) | 5172cbc | 2026-11-07 | pass |
| TEST-TT-065-09 | REQ-TT-065-09 | `make check` (e2e `tests/phone/home.spec.ts`) | 5172cbc | 2026-11-07 | pass |

`make check` on 5172cbc (origin/main f3415c2, nothing newer to rebase on): pytest 534 passed, ruff and
`alembic check` clean, typecheck and build clean, unit tests 136 OK, Playwright 238 passed.

## Seen failing first
- TEST-TT-065-01 to -06: 6 failed, `KeyError: 'numbers'` / `'ideas_and_claude'` (the answer had neither).
- TEST-TT-065-07 to -09: run against the TT-064 UI (the old `frontend/src` checked out over the new one), 8 of the 9 Home tests failed: no My numbers or Ideas and Claude regions, no strip.

## Independent review
Self-review by the building agent over the whole diff; no separate reviewer agent was used.
- My numbers run Analytics' own `first_done_entries`, `lead_items` and `_duration` through `analytics.load`, on only the caller's assigned tasks in projects `permissions.visible_clause` lets through (RISK-TT-065-01, -02). `_context` still checks admin before calling `load`; the Analytics tests are green (RISK-TT-065-03).
- Ideas come from `ideas.list_ideas` (its `_scoped` access), and sessions from `list_sessions(owner_only=True)`. The backend test shows that an application admin does not get another person's session (RISK-TT-065-01).
- Only the caller's own numbers are returned or shown (RISK-TT-065-04).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
