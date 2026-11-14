---
title: "Verification: TT-073"
summary: "Which test verified which requirement of TT-073, with commit, date and result."
type: "spec"
status: "done"
tags: ["spec", "tt-073"]
aliases: ["TT-073"]
related: []
updated: 2026-11-13
---

# Verification: TT-073

_One row per test run that counts as evidence. Result is `pass` or `fail`. Record the commit the run was made on._
_The runs were made on the working tree over 7de53ec (`7de53ec+wt`), before the change's commit, which waits for G4._

| Test | Requirement | Command | Commit | Date | Result |
|---|---|---|---|---|---|
| TEST-TT-073-01 | REQ-TT-073-01 | `make check` (pytest `tests/test_roadmap.py`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-02 | REQ-TT-073-02 | `make check` (pytest `tests/test_roadmap.py`; e2e `tests/roadmap.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-03 | REQ-TT-073-03 | `make check` (e2e `tests/roadmap-model.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-04 | REQ-TT-073-04 | `make check` (e2e `tests/roadmap-model.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-05 | REQ-TT-073-05, REQ-TT-073-06, REQ-TT-073-09 | `make check` (e2e `tests/roadmap-model.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-06 | REQ-TT-073-01, REQ-TT-073-05, REQ-TT-073-12 | `make check` (e2e `tests/roadmap-range.spec.ts`, 4 zooms) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-07 | REQ-TT-073-05, REQ-TT-073-06, REQ-TT-028-03 | `make check` (e2e `tests/roadmap-range.spec.ts`, device scale factor 2) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-08 | REQ-TT-073-05 | `make check` (e2e `tests/phone/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-09 | REQ-TT-073-07, REQ-TT-073-08 | `make check` (e2e `tests/roadmap-range.spec.ts`, 4 zooms) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-10 | REQ-TT-073-09 | `make check` (e2e `tests/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-11 | REQ-TT-073-10, REQ-TT-073-11 | `make check` (e2e `tests/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-12 | REQ-TT-073-12 | `make check` (e2e `tests/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-13 | REQ-TT-073-13 | `make check` (pytest `tests/test_date_range.py`; e2e `tests/roadmap-model.spec.ts`, 300 years at Days) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-14 | REQ-TT-073-14 | `make check` (pytest `tests/test_date_range.py`; e2e `tests/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-15 | REQ-TT-073-15 | `make check` (e2e `tests/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-16 | REQ-TT-073-16 | `make check` (e2e `tests/roadmap-model.spec.ts`, `tests/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-073-17 | REQ-TT-073-17 | `make check` (e2e `tests/roadmap-range.spec.ts`, `tests/phone/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |
| TEST-TT-037-02 | REQ-TT-037-02 | `make check` (e2e `tests/roadmap-fill.spec.ts`, `tests/roadmap-range.spec.ts`) | 7de53ec+wt | 2026-11-13 | pass |

First `make check` on 7de53ec+wt (2026-11-13, before the G4 review): pytest 539 passed, ruff and `alembic check`
clean, typecheck (frontend and e2e) and build clean, unit tests 138 OK, Playwright 263 passed.

`make check` on 7de53ec+wt after the G4 review fixes (2026-11-13): pytest 543 passed, ruff and `alembic check` clean,
typecheck (frontend and e2e) and build clean, unit tests 138 OK, Playwright 270 passed. (An earlier run of the same
tree, overlapping another agent's suite on the laptop, had 3 timeouts in unrelated specs; none recurred.)

## After the G4 review
- TEST-TT-073-13 and -14 failed first: the dates were stored; the SDK dropped `months` silently (no error).
- The `barAt` check failed on a stub; then in the browser: the hover box stayed after its bar scrolled away, the
  month label sat behind the rail, a drag during a scroll saved one day instead of six, and the empty note
  scrolled behind the phone's rail (it lived in the scrolled content at a fixed 232 px).
- TEST-TT-037-02 is explicit again: Days scrolls and Weeks stretches at 1440 px, Months and Quarters stretch a
  seeded short range in a 1920 px window; the long range keeps each zoom's scale (TEST-TT-073-06 checks it).
- TEST-TT-015-02 (`tests/url-filters.spec.ts`) keeps `milestone=none` instead of the dead `months=12`.
- `roadmap-fill.spec.ts` hardened against load before the commit: one test per zoom for TEST-TT-037-01, and
  TEST-TT-037-02 marked slow and waiting for the box to fill before each measurement (21 of 21, `--repeat-each=3`).
- The swipe that starts on a bar (TEST-TT-073-08) passed on the old pointer code as well; it now guards that a
  touch never starts a drag (RISK-TT-073-07).

## Seen failing first
- TEST-TT-073-01 and -02 failed on the old service: 3 of 6 dated bars, window 2026-10-01 to 2027-03-31.
- The model checks first failed on an import (the functions did not exist); with stubs in place, all five failed on
  behaviour (range, ceiling, view, visible items, reveal) before the code was written.
- With the new server and the old timeline: Days drew nothing at the oldest end (a canvas over 100,000 px wide);
  Weeks, Months and Quarters reached the bars but had no Today button; the rail row did not reveal its bar; the
  empty timeline did not pan; the drag test drew nothing at Days. TEST-TT-073-08 (phone swipe) passed on the old
  code too: touch already scrolled; it guards the sticky canvas.

## Existing tests changed
- TEST-TT-028-01: checks the labels of the days in view (the page now holds only the days around the view) and
  seeds a milestone on the 1st of next month, since the range may no longer contain one.
- TEST-TT-028-03: removed; REQ-TT-028-03 is superseded by REQ-TT-073-05 and checked by TEST-TT-073-07.
- TEST-TT-037-01 to -04: the range is the data's, so the windows loop is gone; the stretched cases use Weeks (a
  7-day range always fits in at most four weeks), since Quarters now spans at least three quarters.
- TEST-TT-010-23: no Window select; TEST-TT-010-05: a milestone a year ahead is now in range.
- TEST-TT-010-35: the outline is sampled just left of the fill and above the arrowhead; on the edge itself the
  stretched scale made the blue fill the strongest colour. The outline is drawn (`roadmap-conflict`).
- TEST-TT-010-11, -25 (pytest): the window and the far task follow the new rule; no `months`.

## Performance probe (not kept)
300 rows over 10 years at Days, 60 scroll steps of 250 px: median 16.7 ms, max 18.8 ms per frame (Months: 16.6,
18.8). Chromium on the laptop, the worktree's dev stack.

## Visual check
`roadmap-range-oldest`, `roadmap-range-newest`, `roadmap-range-phone` (re-shot after the review: "Nov 2023" whole
at the rail's edge), `roadmap-range-sticky-label`, and the updated `roadmap-days-zoom`, `roadmap-week-filled` and
`roadmap-conflict` looked at by the building agent.

## Not verified
- Safari, iOS Safari and Firefox: only Chromium and Chromium's phone emulation ran. The canvas is now the size of
  the box, so the iOS canvas limits no longer apply by design, not by test.
- Smoothness by eye with a real wheel or trackpad; only the frame-time probe above.
- Keeping the left-edge date on a window resize (tested for new data only).

## Independent review
Self-review by the building agent over the whole diff; no separate reviewer agent was used.

## Release review (G4)
- **Approved by (role):** the maintainer, 2026-11-13, relayed by the main session (see log.md)
- **Signature / QMS record:** <reference to the signed record in the QMS; never filled in by Claude>
