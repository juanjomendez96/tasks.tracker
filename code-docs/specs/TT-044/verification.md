---
title: "Verification: TT-044"
summary: "Which test verified which requirement of TT-044, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-044"]
aliases: ["TT-044"]
related: []
updated: 2026-11-07
---

# Verification: TT-044

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: TEST-TT-044-01 failed on the old `saveWip` for the stated reason: with the board's GET held,
only `[{"wip_limit": 3}]` was sent; the clear sent no PATCH (`expect.poll` timed out waiting for the
second). With the fix it passes, and the board-columns spec passes 8/8.

`make check` on the fix commit (21097e5): backend 463 passed, ruff and format clean, `alembic check` no
changes, frontend typecheck and build clean, unit tests 124 OK, browser tests 158 passed (4 workers plus
`@alone`).

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-044-01 | REQ-TT-044-01 | `make check` (e2e 158 passed) | 21097e5 | 2026-11-07 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- The ref follows the board's value whenever it changes, so a change made elsewhere (another tab, Settings
  → Columns) is still the reference; a late refetch of an older save briefly shows that value until the
  next refetch brings the latest, as before.
- On a failed PATCH the ref goes back to the board's value, so blurring again retries.
- Colour, done and move send on every action and never compared with the board's copy: not affected.
- `e2e` `tsc --noEmit` reports one error in `analytics-export.spec.ts` (line 98, `string | null`) on main
  too; it is not part of `make check` and is left alone (out of scope).

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
