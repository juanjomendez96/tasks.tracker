---
title: "Verification: TT-037"
summary: "Which test verified which requirement of TT-037, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-037"]
aliases: ["TT-037"]
related: []
updated: 2026-11-06
---

# Verification: TT-037

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._

Red first: `e2e/tests/roadmap-fill.spec.ts` was run on 8eb3d4c (the code before the fix) and all 4 tests
failed for the stated reason, the blank band: TEST-TT-037-01 and 02 at "month, 3 months", TEST-TT-037-03
at "1440 px", TEST-TT-037-04 at "quarter, 6 months" (plot narrower than the box). With the fix, 4/4 passed.

Full suite on 047b078 (2026-11-06): `make check` on stack `tt-033-035` (pytest 430 passed; ruff; alembic
check; typecheck and build; unittest 105 OK; Playwright 145 passed, including TT-028's 500-task and drag
tests and every existing roadmap test unchanged).

Evidence: `e2e/evidence/roadmap-quarter-filled.png` (Quarters, 6 months, 1440 × 900: the plot reaches the
right edge), looked at. The "before" screenshot was shown to the maintainer and then deleted, so it is not
posted.

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-037-01 | REQ-TT-037-01 | `make e2e` inside `make check` (145 passed, ports 6173/9000) | 047b078 | 2026-11-06 | pass |
| TEST-TT-037-02 | REQ-TT-037-02 | `make e2e` inside `make check` (+ the existing roadmap specs) | 047b078 | 2026-11-06 | pass |
| TEST-TT-037-03 | REQ-TT-037-03 | `make e2e` inside `make check` (1440 → 1920 → 1440 px) | 047b078 | 2026-11-06 | pass |
| TEST-TT-037-04 | REQ-TT-037-04 | `make e2e` inside `make check` (today pill, milestone chip, drag +10 days) | 047b078 | 2026-11-06 | pass |

## Independent review
Self-review by the building agent; no independent reviewer ran. Findings:
- Before the first measurement the scale is the base one for one frame, then the chart redraws at the
  stretched scale. Accepted: no visible flicker in the runs, and the scroll position set for today uses
  the layout of that render.
- The width beside the rail is measured on the scrolling box's `clientWidth`, which excludes a vertical
  scrollbar; a stretched plot is never wider than that, so no horizontal scrollbar appears and the
  observer does not loop (RISK-TT-037-02).

## Release review (G4)
- **Approved by (role):** <filled in by a human>
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
