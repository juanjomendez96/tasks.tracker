---
title: "Verification: TT-067"
summary: "Which test verified which requirement of TT-067, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-067"]
aliases: ["TT-067"]
related: []
updated: 2026-11-07
---

# Verification: TT-067

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-067-01 | REQ-TT-067-01 | `make check` (e2e `tests/column-rules.spec.ts`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-02 | REQ-TT-067-02 | `make check` (e2e `tests/column-rules.spec.ts`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-03 | REQ-TT-067-03 | `make check` (e2e `tests/column-rules.spec.ts`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-04 | REQ-TT-067-04, REQ-TT-067-06 | `make check` (e2e `tests/column-rules.spec.ts`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-05 | REQ-TT-067-05 | `make check` (pytest `tests/test_column_rules.py`; unit `tests/test_column_rules_ids.py`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-06 | REQ-TT-067-06 | `make check` (pytest `tests/test_column_rules.py`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-07 | REQ-TT-067-07, REQ-TT-067-08, REQ-TT-067-09 | `make check` (e2e `tests/column-rules.spec.ts`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-08 | REQ-TT-067-10 | `make check` (pytest `tests/test_column_rules.py`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-09 | REQ-TT-067-11 | `make check` (e2e `tests/column-rules.spec.ts`) | ab4d159 | 2026-11-07 | pass |
| TEST-TT-067-10 | REQ-TT-067-11 | `make check` (e2e `tests/phone/column-rules.spec.ts`) | ab4d159 | 2026-11-07 | pass |

`make check` on ab4d159: pytest 537 passed, ruff and `alembic check` clean, typecheck and build clean, unit
tests 137 OK, Playwright 245 passed.

## Seen failing first
- TEST-TT-067-01 failed on the TT-056 editor: "Assignee → Review" was unticked by a late refetch (the flip). A first version with only slow board reads did not reproduce it: TanStack Query cancels an in-flight refetch on the next invalidation, so the stale read must land between a click and that click's late save.
- TEST-TT-067-05 failed on the old sentence ("Turned on description; changed assignee, ..."); TEST-TT-067-06 on the missing route.
- TEST-TT-067-08 passed on the old code: every server path already refused. No broken enforcement path was found; the bypass of problem report 2 is a rule ticked on one column only, addressed by REQ-TT-067-07 to -09.
- The other e2e tests describe UI that did not exist (Save, Discard, the dialogs, the meaning line); they were written with TEST-TT-067-01 and pass on the new code.

## Visual check
`rules-unsaved`, `rules-save-summary`, `rules-history` (and TT-056's `column-rules-*`, updated) looked at by the building agent. The summary dialog's primary button uses the app accent, not the project's, like every portal dialog in the app.

## Independent review
Self-review by the building agent over the whole diff; no separate reviewer agent was used.
- Refetches never touch a dirty draft; a save's own answer becomes `saved`, so its refetch matches (RISK-TT-067-01).
- The history route uses `permissions.authorize(..., "read")`; an outsider gets 404 (RISK-TT-067-05).
- Known gap: Back/Forward with unsaved changes is not caught (scope D3).

## Release review (G4)
Approved by the main session on the maintainer's behalf (delegation, 2026-11-07); see log.md.
